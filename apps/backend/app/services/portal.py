"""Business logic for public citizen portal endpoints."""

from __future__ import annotations

import json
import logging
from typing import Any

from fastapi import BackgroundTasks
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.agents.complaint_agent.authorities import CATEGORY_KEYWORDS, _keyword_score
from app.domain.taxonomy import CATEGORY_TO_DEPARTMENT, DEPARTMENT_METADATA
from app.errors.catalog import (
    ConsistencyDeclinedError,
    ProviderUnavailableError,
    TicketNotFoundError,
    ValidationFieldError,
)
from app.models.enums import MediaType, TicketStatus
from app.models.identity import User
from app.models.org import Category, Department
from app.models.ticket import Ticket, TicketMedia, TicketStatusHistory
from app.repositories.taxonomy import CategoryRepository, DepartmentRepository
from app.repositories.users import UserRepository
from app.schemas.portal import (
    CategoryOptionOut,
    CreateComplaintIn,
    CreateComplaintOut,
    DepartmentOptionOut,
    TrackingResponseOut,
)
from app.services.common import write_audit_log
from app.services.intake_triage import run_background_triage
from app.services.pii_masking import mask_pii
from app.services.runtime import get_runtime
from app.services.status_mapping import db_status_to_lifecycle
from app.services.ticket_codes import (
    generate_ticket_code,
    resolve_ticket_by_identifier,
    resolve_ticket_code,
)
from app.utils.arabic_normalizer import normalize_arabic

logger = logging.getLogger(__name__)

_AUTHORITY_TO_RULE_KEY: dict[str, str] = {
    "water": "Water",
    "electricity": "Electricity",
    "roads": "Roads",
    "garbage": "Environment",
}
_RULE_KEY_TO_AUTHORITY: dict[str, str] = {v: k for k, v in _AUTHORITY_TO_RULE_KEY.items()}

_CONSISTENCY_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "consistent": {"type": "boolean"},
        "reason": {"type": "string"},
    },
    "required": ["consistent", "reason"],
}


def list_departments(db: Session) -> list[DepartmentOptionOut]:
    depts = DepartmentRepository(db).list_ordered()
    categories = CategoryRepository(db).list_ordered()
    cats_by_dept_id: dict[Any, list[Category]] = {}
    for cat in categories:
        cats_by_dept_id.setdefault(cat.default_department_id, []).append(cat)

    ordered_keys = ("water", "electricity", "roads", "garbage")
    dept_by_key = {d.name: d for d in depts if d.name in DEPARTMENT_METADATA}

    result: list[DepartmentOptionOut] = []
    for key in ordered_keys:
        dept = dept_by_key.get(key)
        if dept is None:
            continue
        meta = DEPARTMENT_METADATA[key]
        cat_meta: dict[str, tuple[str, str]] = meta["categories"]  # type: ignore[assignment]
        cat_items: list[CategoryOptionOut] = []
        for cat in cats_by_dept_id.get(dept.id, []):
            if cat.name not in cat_meta:
                continue
            label_en, label_ar = cat_meta[cat.name]
            cat_items.append(
                CategoryOptionOut(
                    id=str(cat.id),
                    key=cat.name,  # type: ignore[arg-type]  # validated against CategoryKey in domain/types
                    name_en=label_en,
                    name_ar=label_ar,
                    label_en=label_en,
                    label_ar=label_ar,
                )
            )
        label_en = str(meta["en"])
        label_ar = str(meta["ar"])
        result.append(
            DepartmentOptionOut(
                id=str(dept.id),
                key=key,  # type: ignore[arg-type]  # validated against DepartmentKey
                name_en=label_en,
                name_ar=label_ar,
                label_en=label_en,
                label_ar=label_ar,
                categories=cat_items,
            )
        )
    return result


def _offline_consistency_check(authority: str, masked_description: str) -> None:
    normalized = normalize_arabic(masked_description, fold_taa_marbuta=True)
    scores = {
        _RULE_KEY_TO_AUTHORITY[rule_key]: _keyword_score(normalized, keywords)
        for rule_key, keywords in CATEGORY_KEYWORDS.items()
    }
    chosen_score = scores.get(authority, 0)
    if chosen_score > 0:
        return
    best_other = max(
        (score for dept_key, score in scores.items() if dept_key != authority),
        default=0,
    )
    if best_other == 0:
        return
    winners = [
        dept_key
        for dept_key, score in scores.items()
        if dept_key != authority and score == best_other
    ]
    if len(winners) == 1:
        suggested = winners[0]
        suggested_label = str(DEPARTMENT_METADATA[suggested]["en"])
        chosen_label = str(DEPARTMENT_METADATA[authority]["en"])
        reason = (
            f"Complaint description appears to belong to {suggested_label} "
            f"rather than {chosen_label}."
        )
        raise ConsistencyDeclinedError(reason, details={"reason": reason, "suggested": suggested})


def check_authority_consistency(
    *,
    authority: str,
    description: str,
    address_text: str | None,
    citizen_name: str,
    citizen_national_id: str,
) -> None:
    """Validate that the masked complaint matches the selected authority (fail-closed if live)."""
    masked_desc = mask_pii(
        description, citizen_name=citizen_name, national_id=citizen_national_id
    )
    masked_addr = (
        mask_pii(address_text, citizen_name=citizen_name, national_id=citizen_national_id)
        if address_text
        else ""
    )

    gateway = get_runtime().gateway
    if not gateway.router.has_keys:
        _offline_consistency_check(authority, masked_desc)
        return

    dept_label = str(DEPARTMENT_METADATA[authority]["en"])
    system_prompt = (
        "You validate whether a citizen complaint matches the chosen municipal department. "
        "Available departments: water (Water & Sanitation), electricity (Electricity & Street Lighting), "
        "roads (Roads & Sidewalks), garbage (Garbage & Cleanliness). "
        "Reply strictly as JSON matching the schema: {consistent: boolean, reason: string}."
    )
    user_prompt = (
        f"Chosen authority: {authority} ({dept_label})\n"
        f"Description: {masked_desc}\n"
        f"Landmark: {masked_addr or 'N/A'}"
    )
    try:
        response = gateway.generate(
            messages=[{"role": "user", "content": user_prompt}],
            system_prompt=system_prompt,
            response_schema=_CONSISTENCY_SCHEMA,
            temperature=0.0,
            max_tokens=200,
        )
        parsed = json.loads(response.text)
        consistent = bool(parsed["consistent"])
        reason = str(parsed.get("reason") or "").strip()
    except Exception as exc:  # noqa: BLE001
        logger.warning("authority consistency check failed-closed type=%s", type(exc).__name__)
        raise ProviderUnavailableError(
            "Unable to verify complaint authority right now. Please try again shortly.",
            internal_message=str(exc),
        ) from None

    if not consistent:
        decline_msg = reason or (
            f"The complaint description does not match the selected authority ({dept_label})."
        )
        raise ConsistencyDeclinedError(decline_msg, details={"reason": decline_msg})


def _get_or_create_citizen(
    db: Session,
    *,
    name: str,
    national_id: str,
) -> User:
    existing = db.query(User).filter(User.national_id == national_id).first()
    if existing is not None:
        return existing

    user = User(
        name=name,
        national_id=national_id,
        password_hash="anonymous-citizen-submission",
    )
    db.add(user)
    db.flush()

    citizen_role = UserRepository(db).get_role_by_name("citizen")
    if citizen_role is not None:
        UserRepository(db).assign_role(user.id, citizen_role.id)
    return user


def _allocate_ticket_code(db: Session) -> str:
    for _ in range(10):
        candidate = generate_ticket_code()
        exists = db.query(Ticket.id).filter(Ticket.ticket_code == candidate).first()
        if exists is None:
            return candidate
    raise RuntimeError("Failed to allocate unique ticket_code")


def submit_complaint(
    db: Session,
    payload: CreateComplaintIn,
    *,
    background_tasks: BackgroundTasks | None = None,
) -> CreateComplaintOut:
    dept = DepartmentRepository(db).get_by_name(payload.authority)
    if dept is None:
        raise ValidationFieldError(
            "Selected municipal authority does not exist.",
            field="authority",
            violation="unknown_authority",
        )

    check_authority_consistency(
        authority=payload.authority,
        description=payload.description,
        address_text=payload.location.address_text,
        citizen_name=payload.citizen.name,
        citizen_national_id=payload.citizen.national_id,
    )

    try:
        citizen = _get_or_create_citizen(
            db, name=payload.citizen.name, national_id=payload.citizen.national_id
        )
        ticket_code = _allocate_ticket_code(db)

        ticket = Ticket(
            citizen_id=citizen.id,
            department_id=dept.id,
            category_id=None,
            severity=None,
            status=TicketStatus.submitted,
            title=ticket_code,
            ticket_code=ticket_code,
            description=payload.description,
            lat=payload.location.lat,
            lng=payload.location.lon,
            address=payload.location.address_text,
            governorate=payload.location.governorate,
            needs_manual_review=False,
            recommendations=[],
        )
        db.add(ticket)
        db.flush()

        for att in payload.attachments:
            db.add(
                TicketMedia(
                    ticket_id=ticket.id,
                    type=MediaType.image,
                    url=att.object_key,
                )
            )

        db.add(
            TicketStatusHistory(
                ticket_id=ticket.id,
                from_status=None,
                to_status=TicketStatus.submitted,
                changed_by=None,
                reason="Complaint submitted",
            )
        )
        write_audit_log(
            db,
            actor_id=None,
            action="submit_complaint",
            entity_type="ticket",
            entity_id=ticket.id,
            after={
                "ticket_code": ticket_code,
                "authority": payload.authority,
                "status": "Received",
            },
        )
        db.commit()
        if background_tasks is not None:
            background_tasks.add_task(run_background_triage, ticket.id)
    except IntegrityError as exc:
        db.rollback()
        raise ValidationFieldError(
            "Unable to persist complaint due to data constraint conflict.",
            field="payload",
            violation="integrity_conflict",
            internal_message=str(exc),
        ) from None

    return CreateComplaintOut(ticket_id=ticket_code)


def track_ticket(db: Session, ticket_id: str) -> TrackingResponseOut:
    ticket = resolve_ticket_by_identifier(db, ticket_id)
    if ticket is None:
        raise TicketNotFoundError()

    category_key: str | None = None
    if ticket.category_id is not None:
        cat = db.get(Category, ticket.category_id)
        if cat is not None and cat.name in CATEGORY_TO_DEPARTMENT:
            category_key = cat.name

    department_key: str | None = None
    if ticket.department_id is not None:
        dept = db.get(Department, ticket.department_id)
        if dept is not None and dept.name in DEPARTMENT_METADATA:
            department_key = dept.name

    lifecycle_status = db_status_to_lifecycle(
        ticket.status, decline_reason=ticket.decline_reason
    )
    return TrackingResponseOut(
        ticket_id=resolve_ticket_code(ticket),
        status=lifecycle_status,  # type: ignore[arg-type]  # validated against TicketLifecycleStatus
        category=category_key,  # type: ignore[arg-type]  # validated against CategoryKey
        department=department_key,  # type: ignore[arg-type]  # validated against DepartmentKey
        created_at=ticket.created_at,  # type: ignore[arg-type]  # datetime from DB
        updated_at=ticket.updated_at,  # type: ignore[arg-type]  # datetime from DB
        decline_reason=ticket.decline_reason if lifecycle_status == "Declined" else None,
    )
