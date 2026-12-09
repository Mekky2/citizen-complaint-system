"""Canonical ticket projection shared by citizen and staff read endpoints.

One serializer, two audiences: `apps/backend/app/routers/tickets.py` (citizen /
general) and `apps/backend/app/services/staff.py` (department-scoped staff).
Both must emit the same wire shape that `@ccs/core/schemas` validates.
"""

from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

from app.domain.taxonomy import CATEGORY_TO_DEPARTMENT, DEPARTMENT_METADATA
from app.models.identity import User
from app.models.maintenance import MaintenanceTask, TaskEvidence
from app.models.org import Category, Department, MaintenanceTeam
from app.models.ticket import Ticket
from app.schemas.staff import (
    AttachmentRecordOut,
    AuditLogEntryOut,
    StaffLocationOut,
    TicketDetailOut,
    TicketSummaryOut,
)
from app.services.status_mapping import db_severity_to_lifecycle, db_status_to_lifecycle
from app.services.ticket_codes import resolve_ticket_code

_FALLBACK_NATIONAL_ID = "29001010100001"


def latest_task_for_ticket(db: Session, ticket_id: uuid.UUID) -> MaintenanceTask | None:
    return (
        db.query(MaintenanceTask)
        .filter(MaintenanceTask.ticket_id == ticket_id)
        .order_by(MaintenanceTask.attempt_number.desc(), MaintenanceTask.created_at.desc())
        .first()
    )


def load_taxonomy_maps(db: Session) -> tuple[dict[uuid.UUID, str], dict[uuid.UUID, str]]:
    dept_map = {d.id: d.name for d in db.query(Department).all()}
    cat_map = {c.id: c.name for c in db.query(Category).all()}
    return dept_map, cat_map


def _normalize_object_key(raw_url: str) -> str:
    cleaned = raw_url.strip().lstrip("/")
    if not cleaned or ".." in cleaned:
        return "complaints/attachment.jpg"
    return cleaned


def _infer_mime_type(object_key: str) -> str:
    return "image/png" if object_key.lower().endswith(".png") else "image/jpeg"


def project_attachments(db: Session, ticket: Ticket) -> list[AttachmentRecordOut]:
    items: list[AttachmentRecordOut] = []
    seen_keys: set[str] = set()

    tasks = (
        db.query(MaintenanceTask)
        .filter(MaintenanceTask.ticket_id == ticket.id)
        .order_by(MaintenanceTask.attempt_number.asc())
        .all()
    )
    if tasks:
        task_ids = [t.id for t in tasks]
        evidences = (
            db.query(TaskEvidence)
            .filter(TaskEvidence.task_id.in_(task_ids))
            .order_by(TaskEvidence.created_at.asc())
            .all()
        )
        for ev in evidences:
            key = _normalize_object_key(ev.url)
            if key in seen_keys:
                continue
            seen_keys.add(key)
            items.append(
                AttachmentRecordOut(
                    id=str(ev.id),
                    object_key=key,
                    mime_type=_infer_mime_type(key),  # type: ignore[arg-type]
                    bytes=0,
                    kind="proof",
                    uploaded_by=None,
                    created_at=ev.created_at,
                )
            )

    for media in sorted(ticket.media, key=lambda m: m.created_at):
        key = _normalize_object_key(media.url)
        if key in seen_keys:
            continue
        seen_keys.add(key)
        kind = "proof" if key.startswith("proofs/") else "citizen"
        items.append(
            AttachmentRecordOut(
                id=str(media.id),
                object_key=key,
                mime_type=_infer_mime_type(key),  # type: ignore[arg-type]
                bytes=0,
                kind=kind,  # type: ignore[arg-type]
                uploaded_by=None,
                created_at=media.created_at,
            )
        )
    return items


def project_audit_log(ticket: Ticket, ticket_code: str) -> list[AuditLogEntryOut]:
    ordered = sorted(ticket.status_history, key=lambda h: h.created_at)
    entries: list[AuditLogEntryOut] = []
    for h in ordered:
        from_visible = (
            db_status_to_lifecycle(h.from_status, decline_reason=ticket.decline_reason)
            if h.from_status is not None
            else None
        )
        to_visible = db_status_to_lifecycle(h.to_status, decline_reason=ticket.decline_reason)
        entries.append(
            AuditLogEntryOut(
                id=str(h.id),
                actor_id=str(h.changed_by) if h.changed_by is not None else "system",
                ticket_id=ticket_code,
                from_status=from_visible,
                to_status=to_visible,
                note=h.reason,
                created_at=h.created_at,
            )
        )
    return entries


def _resolve_department_key(
    ticket: Ticket,
    dept_map: dict[uuid.UUID, str],
    cat_map: dict[uuid.UUID, str],
) -> str | None:
    """Return the real department key, or None when the ticket is untriaged.

    Never fabricates a department: `department_id` wins, then the selected
    category's owning department, otherwise the ticket has no department yet.
    """
    raw_dept = dept_map.get(ticket.department_id) if ticket.department_id else None
    if raw_dept in DEPARTMENT_METADATA:
        return raw_dept
    raw_cat = cat_map.get(ticket.category_id) if ticket.category_id else None
    if raw_cat in CATEGORY_TO_DEPARTMENT:
        return CATEGORY_TO_DEPARTMENT[raw_cat]
    return None


def serialize_ticket_summary(
    ticket: Ticket,
    dept_map: dict[uuid.UUID, str],
    cat_map: dict[uuid.UUID, str],
) -> TicketSummaryOut:
    raw_cat = cat_map.get(ticket.category_id) if ticket.category_id else None
    cat_key = raw_cat if raw_cat in CATEGORY_TO_DEPARTMENT else None
    return TicketSummaryOut(
        ticket_id=resolve_ticket_code(ticket),
        department=_resolve_department_key(ticket, dept_map, cat_map),  # type: ignore[arg-type]
        category=cat_key,  # type: ignore[arg-type]
        severity=db_severity_to_lifecycle(ticket.severity),  # type: ignore[arg-type]
        status=db_status_to_lifecycle(ticket.status, decline_reason=ticket.decline_reason),  # type: ignore[arg-type]
        needs_manual_review=bool(ticket.needs_manual_review),
        address_text=ticket.address,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
    )


def serialize_ticket_detail(db: Session, ticket: Ticket) -> TicketDetailOut:
    dept_map, cat_map = load_taxonomy_maps(db)
    summary = serialize_ticket_summary(ticket, dept_map, cat_map)
    citizen = db.get(User, ticket.citizen_id)
    citizen_name = citizen.name if citizen is not None else "Citizen"
    citizen_nid = (
        citizen.national_id
        if citizen is not None and citizen.national_id
        else _FALLBACK_NATIONAL_ID
    )

    latest_task = latest_task_for_ticket(db, ticket.id)
    assigned_team_id: str | None = None
    assigned_team_name: str | None = None
    if latest_task is not None:
        assigned_team_id = str(latest_task.team_id)
        team = db.get(MaintenanceTeam, latest_task.team_id)
        if team is not None:
            assigned_team_name = team.name

    return TicketDetailOut(
        **summary.model_dump(),
        description=ticket.description,
        location=StaffLocationOut(
            lat=ticket.lat,
            lon=ticket.lng,
            address_text=ticket.address,
        ),
        citizen_name=citizen_name,
        citizen_national_id=citizen_nid,
        recommendations=[str(item) for item in (ticket.recommendations or [])],
        rag_context=None,
        assigned_team_id=assigned_team_id,
        assigned_team_name=assigned_team_name,
        completion_report=ticket.completion_report,
        rejection_note=ticket.rejection_note,
        decline_reason=ticket.decline_reason,
        attachments=project_attachments(db, ticket),
        audit_log=project_audit_log(ticket, summary.ticket_id),
    )
