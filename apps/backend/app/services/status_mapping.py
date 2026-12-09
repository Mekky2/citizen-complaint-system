"""DB <-> lifecycle status/severity mapping and queue severity ranking."""

from __future__ import annotations

from typing import Final

from app.domain.types import SeverityLevel, TicketLifecycleStatus
from app.models.enums import Severity, TicketStatus

SEVERITY_SORT_RANK: Final[dict[str, int]] = {
    "Critical": 0,
    "High": 1,
    "Medium": 2,
    "Low": 3,
    "Unclassified": 4,
}


def db_status_to_lifecycle(
    db_status: TicketStatus, *, decline_reason: str | None = None
) -> TicketLifecycleStatus:
    mapping: dict[TicketStatus, TicketLifecycleStatus] = {
        TicketStatus.submitted: "Received",
        TicketStatus.under_ai_review: "Received",
        TicketStatus.awaiting_approval: "Pending",
        TicketStatus.assigned: "Approved",
        TicketStatus.in_progress: "In Progress",
        TicketStatus.pending_verification: "Verifying",
        TicketStatus.completed: "Done",
        TicketStatus.cancelled: "Dismissed",
    }
    if db_status == TicketStatus.rejected:
        return "Declined" if decline_reason else "Dismissed"
    return mapping[db_status]


def db_severity_to_lifecycle(severity: Severity | None) -> SeverityLevel:
    if severity is None:
        return "Unclassified"
    return {
        Severity.critical: "Critical",
        Severity.high: "High",
        Severity.medium: "Medium",
        Severity.low: "Low",
    }[severity]


def lifecycle_severity_to_db(severity: str) -> Severity | None:
    return {
        "Critical": Severity.critical,
        "High": Severity.high,
        "Medium": Severity.medium,
        "Low": Severity.low,
        "Unclassified": None,
    }[severity]
