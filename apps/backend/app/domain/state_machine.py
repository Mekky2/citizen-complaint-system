"""
Pure ticket lifecycle state machine and transition validators.

Contains zero FastAPI or SQLAlchemy imports so domain rules stay testable
in isolation and reusable across services and workers.

Covers both:
1. The v1 MVP visible lifecycle state machine defined in
   ``docs/tech/ticket-workflow.md`` (``LifecycleStatus``).
2. The persisted DB enum workflow (``DbTicketStatus``) used by the
   existing ticket, AI, supervisor, maintenance, and verification services.
"""

from __future__ import annotations

import enum
from dataclasses import dataclass


class InvalidStateTransitionError(ValueError):
    """Raised when a ticket transition violates the state machine."""


class ProcessingStatus(str, enum.Enum):
    """Internal worker/orchestrator job processing states."""

    QUEUED = "Queued"
    PROCESSING = "Processing"
    COMPLETED = "Completed"
    FAILED = "Failed"


class LifecycleStatus(str, enum.Enum):
    """Visible v1 MVP ticket lifecycle states (docs/tech/ticket-workflow.md)."""

    RECEIVED = "Received"
    DECLINED = "Declined"
    PENDING = "Pending"
    APPROVED = "Approved"
    DISMISSED = "Dismissed"
    IN_PROGRESS = "In Progress"
    VERIFYING = "Verifying"
    DONE = "Done"


class LifecycleActor(str, enum.Enum):
    """Actors permitted to trigger visible lifecycle transitions."""

    BACKEND = "backend"
    ORCHESTRATOR = "orchestrator"
    REVIEWER = "reviewer"
    MAINTENANCE = "maintenance"


@dataclass(frozen=True)
class LifecycleTransition:
    from_status: LifecycleStatus | None
    to_status: LifecycleStatus
    actor: LifecycleActor


LIFECYCLE_TRANSITIONS: tuple[LifecycleTransition, ...] = (
    LifecycleTransition(None, LifecycleStatus.RECEIVED, LifecycleActor.BACKEND),
    LifecycleTransition(None, LifecycleStatus.DECLINED, LifecycleActor.ORCHESTRATOR),
    LifecycleTransition(
        LifecycleStatus.RECEIVED, LifecycleStatus.PENDING, LifecycleActor.ORCHESTRATOR
    ),
    LifecycleTransition(
        LifecycleStatus.PENDING, LifecycleStatus.APPROVED, LifecycleActor.REVIEWER
    ),
    LifecycleTransition(
        LifecycleStatus.PENDING, LifecycleStatus.DISMISSED, LifecycleActor.REVIEWER
    ),
    LifecycleTransition(
        LifecycleStatus.APPROVED, LifecycleStatus.IN_PROGRESS, LifecycleActor.REVIEWER
    ),
    LifecycleTransition(
        LifecycleStatus.IN_PROGRESS, LifecycleStatus.VERIFYING, LifecycleActor.MAINTENANCE
    ),
    LifecycleTransition(
        LifecycleStatus.VERIFYING, LifecycleStatus.DONE, LifecycleActor.REVIEWER
    ),
    LifecycleTransition(
        LifecycleStatus.VERIFYING, LifecycleStatus.IN_PROGRESS, LifecycleActor.REVIEWER
    ),
)

ALLOWED_LIFECYCLE_TRANSITIONS: dict[LifecycleStatus | None, frozenset[LifecycleStatus]] = {
    None: frozenset({LifecycleStatus.RECEIVED, LifecycleStatus.DECLINED}),
    LifecycleStatus.RECEIVED: frozenset({LifecycleStatus.PENDING}),
    LifecycleStatus.DECLINED: frozenset(),
    LifecycleStatus.PENDING: frozenset({LifecycleStatus.APPROVED, LifecycleStatus.DISMISSED}),
    LifecycleStatus.APPROVED: frozenset({LifecycleStatus.IN_PROGRESS}),
    LifecycleStatus.DISMISSED: frozenset(),
    LifecycleStatus.IN_PROGRESS: frozenset({LifecycleStatus.VERIFYING}),
    LifecycleStatus.VERIFYING: frozenset(
        {LifecycleStatus.DONE, LifecycleStatus.IN_PROGRESS}
    ),
    LifecycleStatus.DONE: frozenset(),
}

_TRANSITION_ACTORS: dict[tuple[LifecycleStatus | None, LifecycleStatus], frozenset[LifecycleActor]] = {
    (t.from_status, t.to_status): frozenset({t.actor}) for t in LIFECYCLE_TRANSITIONS
}

TERMINAL_LIFECYCLE_STATUSES: frozenset[LifecycleStatus] = frozenset(
    {LifecycleStatus.DECLINED, LifecycleStatus.DISMISSED, LifecycleStatus.DONE}
)


def _coerce_lifecycle(value: LifecycleStatus | str | None) -> LifecycleStatus | None:
    if value is None or isinstance(value, LifecycleStatus):
        return value
    try:
        return LifecycleStatus(value)
    except ValueError as exc:
        raise InvalidStateTransitionError(f"Unknown lifecycle status: {value!r}") from exc


def _coerce_actor(value: LifecycleActor | str | None) -> LifecycleActor | None:
    if value is None or isinstance(value, LifecycleActor):
        return value
    try:
        return LifecycleActor(value)
    except ValueError as exc:
        raise InvalidStateTransitionError(f"Unknown lifecycle actor: {value!r}") from exc


def can_transition_lifecycle(
    from_status: LifecycleStatus | str | None,
    to_status: LifecycleStatus | str,
    *,
    actor: LifecycleActor | str | None = None,
) -> bool:
    """Return True if ``from_status -> to_status`` (and optional ``actor``) is valid."""
    try:
        validate_lifecycle_transition(from_status, to_status, actor=actor)
        return True
    except InvalidStateTransitionError:
        return False


def validate_lifecycle_transition(
    from_status: LifecycleStatus | str | None,
    to_status: LifecycleStatus | str,
    *,
    actor: LifecycleActor | str | None = None,
) -> LifecycleStatus:
    """Validate a visible lifecycle transition, returning the normalized target status."""
    src = _coerce_lifecycle(from_status)
    dst = _coerce_lifecycle(to_status)
    if dst is None:
        raise InvalidStateTransitionError("Target lifecycle status cannot be None")

    allowed = ALLOWED_LIFECYCLE_TRANSITIONS.get(src, frozenset())
    if dst not in allowed:
        src_label = src.value if src is not None else "<initial>"
        raise InvalidStateTransitionError(
            f"Invalid lifecycle transition from '{src_label}' to '{dst.value}'"
        )

    coerced_actor = _coerce_actor(actor)
    if coerced_actor is not None:
        allowed_actors = _TRANSITION_ACTORS.get((src, dst), frozenset())
        if coerced_actor not in allowed_actors:
            src_label = src.value if src is not None else "<initial>"
            raise InvalidStateTransitionError(
                f"Actor '{coerced_actor.value}' cannot transition '{src_label}' -> '{dst.value}'"
            )

    return dst


def is_terminal_lifecycle(status: LifecycleStatus | str) -> bool:
    coerced = _coerce_lifecycle(status)
    return coerced in TERMINAL_LIFECYCLE_STATUSES


# ---------------------------------------------------------------------------
# Persisted PostgreSQL ticket_status_enum state machine
# ---------------------------------------------------------------------------


class DbTicketStatus(str, enum.Enum):
    """Persisted DB ticket statuses matching ``ticket_status_enum``."""

    SUBMITTED = "submitted"
    UNDER_AI_REVIEW = "under_ai_review"
    AWAITING_APPROVAL = "awaiting_approval"
    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    PENDING_VERIFICATION = "pending_verification"
    COMPLETED = "completed"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


ALLOWED_DB_TRANSITIONS: dict[DbTicketStatus | None, frozenset[DbTicketStatus]] = {
    None: frozenset({DbTicketStatus.SUBMITTED}),
    DbTicketStatus.SUBMITTED: frozenset(
        {
            DbTicketStatus.UNDER_AI_REVIEW,
            DbTicketStatus.AWAITING_APPROVAL,
            DbTicketStatus.CANCELLED,
        }
    ),
    DbTicketStatus.UNDER_AI_REVIEW: frozenset(
        {
            DbTicketStatus.AWAITING_APPROVAL,
            DbTicketStatus.SUBMITTED,  # AI callback failure rolls status back for retry
            DbTicketStatus.CANCELLED,
        }
    ),
    DbTicketStatus.AWAITING_APPROVAL: frozenset(
        {DbTicketStatus.ASSIGNED, DbTicketStatus.REJECTED, DbTicketStatus.CANCELLED}
    ),
    DbTicketStatus.ASSIGNED: frozenset(
        {DbTicketStatus.IN_PROGRESS, DbTicketStatus.CANCELLED}
    ),
    DbTicketStatus.IN_PROGRESS: frozenset(
        {
            DbTicketStatus.IN_PROGRESS,
            DbTicketStatus.PENDING_VERIFICATION,
            DbTicketStatus.CANCELLED,
        }
    ),
    DbTicketStatus.PENDING_VERIFICATION: frozenset(
        {
            DbTicketStatus.COMPLETED,
            DbTicketStatus.ASSIGNED,
            DbTicketStatus.IN_PROGRESS,
        }
    ),
    DbTicketStatus.COMPLETED: frozenset(),
    DbTicketStatus.REJECTED: frozenset(),
    DbTicketStatus.CANCELLED: frozenset(),
}

TERMINAL_DB_STATUSES: frozenset[DbTicketStatus] = frozenset(
    {DbTicketStatus.COMPLETED, DbTicketStatus.REJECTED, DbTicketStatus.CANCELLED}
)


def _coerce_db_status(value: enum.Enum | str | None) -> DbTicketStatus | None:
    if value is None:
        return None
    if isinstance(value, DbTicketStatus):
        return value
    raw = value.value if isinstance(value, enum.Enum) else value
    try:
        return DbTicketStatus(raw)
    except ValueError as exc:
        raise InvalidStateTransitionError(f"Unknown DB ticket status: {value!r}") from exc


def can_transition_db(
    from_status: enum.Enum | str | None,
    to_status: enum.Enum | str,
) -> bool:
    try:
        validate_db_transition(from_status, to_status)
        return True
    except InvalidStateTransitionError:
        return False


def validate_db_transition(
    from_status: enum.Enum | str | None,
    to_status: enum.Enum | str,
) -> DbTicketStatus:
    src = _coerce_db_status(from_status)
    dst = _coerce_db_status(to_status)
    if dst is None:
        raise InvalidStateTransitionError("Target DB ticket status cannot be None")

    allowed = ALLOWED_DB_TRANSITIONS.get(src, frozenset())
    if dst not in allowed:
        src_label = src.value if src is not None else "<initial>"
        raise InvalidStateTransitionError(
            f"Invalid DB ticket transition from '{src_label}' to '{dst.value}'"
        )
    return dst


def is_terminal_db(status: enum.Enum | str) -> bool:
    coerced = _coerce_db_status(status)
    return coerced in TERMINAL_DB_STATUSES
