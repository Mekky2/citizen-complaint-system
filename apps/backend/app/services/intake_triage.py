"""Background AI triage for newly submitted citizen complaints (Received -> Pending)."""

from __future__ import annotations

import logging
import uuid
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.agents.complaint_agent.authorities import urgency_for_text
from app.db import SessionLocal
from app.domain.taxonomy import DEPARTMENT_METADATA
from app.domain.types import CategoryKey, DepartmentKey
from app.models.enums import Severity, TicketStatus
from app.models.identity import User
from app.models.org import Department
from app.models.ticket import Ticket, TicketStatusHistory
from app.repositories.taxonomy import CategoryRepository
from app.services.common import write_audit_log
from app.services.pii_masking import mask_pii
from app.services.runtime import get_runtime

logger = logging.getLogger(__name__)

TriageSeverity = Literal["Critical", "High", "Medium", "Low"]

_SEVERITY_TO_ENUM: dict[TriageSeverity, Severity] = {
    "Critical": Severity.critical,
    "High": Severity.high,
    "Medium": Severity.medium,
    "Low": Severity.low,
}

_URGENCY_TO_SEVERITY: dict[str, TriageSeverity] = {
    "critical": "Critical",
    "high": "High",
    "medium": "Medium",
    "low": "Low",
}


class TriageAnalysisOut(BaseModel):
    """Strict Pydantic v2 output contract for background AI triage."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    category: CategoryKey
    severity: TriageSeverity
    recommendations: list[str] = Field(min_length=1, max_length=5)


def _department_categories(dept_key: DepartmentKey | str) -> list[str]:
    meta = DEPARTMENT_METADATA.get(dept_key)
    if not meta:
        return []
    cats: dict[str, tuple[str, str]] = meta["categories"]  # type: ignore[assignment]
    return list(cats.keys())


def _build_triage_schema(allowed_categories: list[str]) -> dict[str, Any]:
    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "category": {"type": "string", "enum": allowed_categories},
            "severity": {
                "type": "string",
                "enum": ["Critical", "High", "Medium", "Low"],
            },
            "recommendations": {
                "type": "array",
                "items": {"type": "string"},
                "minItems": 2,
                "maxItems": 5,
            },
        },
        "required": ["category", "severity", "recommendations"],
    }


def _offline_triage(
    dept_key: DepartmentKey | str,
    masked_description: str,
    allowed_categories: list[str],
) -> TriageAnalysisOut:
    urgency, _ = urgency_for_text(masked_description)
    severity = _URGENCY_TO_SEVERITY.get(urgency, "Medium")
    category: CategoryKey = allowed_categories[0]  # type: ignore[assignment]
    dept_label = str(DEPARTMENT_METADATA[dept_key]["en"])
    return TriageAnalysisOut(
        category=category,
        severity=severity,
        recommendations=[
            f"Inspect reported {dept_label.lower()} issue on site and assess immediate safety.",
            "Assign the nearest maintenance team with standard field equipment.",
        ],
    )


def _run_llm_triage(
    *,
    dept_key: DepartmentKey | str,
    masked_description: str,
    masked_address: str,
) -> TriageAnalysisOut:
    allowed_categories = _department_categories(dept_key)
    if not allowed_categories:
        raise ValueError(f"No categories configured for department '{dept_key}'")

    gateway = get_runtime().gateway
    if not gateway.router.has_keys:
        return _offline_triage(dept_key, masked_description, allowed_categories)

    dept_label = str(DEPARTMENT_METADATA[dept_key]["en"])
    cat_lines = "\n".join(
        f"- {k}: {DEPARTMENT_METADATA[dept_key]['categories'][k][0]}"  # type: ignore[index]
        for k in allowed_categories
    )
    system_prompt = (
        "You are a municipal complaint triage classifier. "
        "Pick the single best category from the allowed list for the assigned department, "
        "classify severity (Critical, High, Medium, Low), and provide 2 to 5 concise, "
        "actionable operational recommendations strictly in English. "
        "Reply only with JSON matching the schema."
    )
    user_prompt = (
        f"Department: {dept_key} ({dept_label})\n"
        f"Allowed categories:\n{cat_lines}\n\n"
        f"Complaint description: {masked_description}\n"
        f"Landmark: {masked_address or 'N/A'}"
    )
    response = gateway.generate(
        messages=[{"role": "user", "content": user_prompt}],
        system_prompt=system_prompt,
        response_schema=_build_triage_schema(allowed_categories),
        temperature=0.0,
        max_tokens=450,
    )
    parsed = TriageAnalysisOut.model_validate_json(response.text)
    if parsed.category not in allowed_categories:
        raise ValueError(f"Category '{parsed.category}' not in {dept_key}")
    cleaned_recs = [line.strip() for line in parsed.recommendations if line.strip()][:5]
    if not cleaned_recs:
        raise ValueError("Empty recommendations returned by triage model")
    return TriageAnalysisOut(
        category=parsed.category,
        severity=parsed.severity,
        recommendations=cleaned_recs,
    )


def _apply_success(
    db: Session,
    ticket: Ticket,
    analysis: TriageAnalysisOut,
) -> None:
    cat = CategoryRepository(db).get_by_name(analysis.category)
    if cat is None or cat.default_department_id != ticket.department_id:
        raise ValueError(f"Resolved category '{analysis.category}' mismatches ticket department")

    ticket.category_id = cat.id
    ticket.severity = _SEVERITY_TO_ENUM[analysis.severity]
    ticket.recommendations = list(analysis.recommendations)
    ticket.needs_manual_review = False
    ticket.status = TicketStatus.awaiting_approval

    db.add(
        TicketStatusHistory(
            ticket_id=ticket.id,
            from_status=TicketStatus.submitted,
            to_status=TicketStatus.awaiting_approval,
            changed_by=None,
            reason="AI triage completed",
        )
    )
    write_audit_log(
        db,
        actor_id=None,
        action="ai_intake_triage",
        entity_type="ticket",
        entity_id=ticket.id,
        before={"status": "Received"},
        after={
            "status": "Pending",
            "category": analysis.category,
            "severity": analysis.severity,
            "needs_manual_review": False,
        },
    )
    db.commit()


def _apply_manual_review_fallback(db: Session, ticket: Ticket, reason: str) -> None:
    ticket.severity = None
    ticket.recommendations = []
    ticket.needs_manual_review = True
    ticket.status = TicketStatus.awaiting_approval

    db.add(
        TicketStatusHistory(
            ticket_id=ticket.id,
            from_status=TicketStatus.submitted,
            to_status=TicketStatus.awaiting_approval,
            changed_by=None,
            reason=reason,
        )
    )
    write_audit_log(
        db,
        actor_id=None,
        action="ai_intake_triage_fallback",
        entity_type="ticket",
        entity_id=ticket.id,
        before={"status": "Received"},
        after={
            "status": "Pending",
            "severity": "Unclassified",
            "needs_manual_review": True,
        },
    )
    db.commit()


def run_background_triage(ticket_id: uuid.UUID) -> None:
    """Analyze a newly submitted ticket in a fresh DB session and move it Received -> Pending."""
    with SessionLocal() as db:
        ticket = db.get(Ticket, ticket_id)
        if ticket is None or ticket.status != TicketStatus.submitted:
            return

        dept = db.get(Department, ticket.department_id) if ticket.department_id else None
        if dept is None or dept.name not in DEPARTMENT_METADATA:
            _apply_manual_review_fallback(db, ticket, "Unknown department; flagged for review")
            return

        citizen = db.get(User, ticket.citizen_id)
        citizen_name = citizen.name if citizen else None
        citizen_nid = citizen.national_id if citizen else None
        masked_desc = mask_pii(
            ticket.description, citizen_name=citizen_name, national_id=citizen_nid
        )
        masked_addr = (
            mask_pii(ticket.address, citizen_name=citizen_name, national_id=citizen_nid)
            if ticket.address
            else ""
        )

        try:
            analysis = _run_llm_triage(
                dept_key=dept.name,
                masked_description=masked_desc,
                masked_address=masked_addr,
            )
            _apply_success(db, ticket, analysis)
        except Exception as exc:  # noqa: BLE001 - background triage must always unblock the queue
            logger.warning(
                "background triage fallback ticket_id=%s type=%s",
                ticket_id,
                type(exc).__name__,
            )
            db.rollback()
            fresh_ticket = db.get(Ticket, ticket_id)
            if fresh_ticket is not None and fresh_ticket.status == TicketStatus.submitted:
                _apply_manual_review_fallback(
                    db, fresh_ticket, "AI triage failed; flagged for manual review"
                )


__all__ = ["TriageAnalysisOut", "run_background_triage"]
