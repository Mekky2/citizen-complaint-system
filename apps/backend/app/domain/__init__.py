"""Pure domain models and invariant validators (framework-agnostic)."""

from app.domain.state_machine import (
    ALLOWED_DB_TRANSITIONS,
    ALLOWED_LIFECYCLE_TRANSITIONS,
    TERMINAL_DB_STATUSES,
    TERMINAL_LIFECYCLE_STATUSES,
    DbTicketStatus,
    InvalidStateTransitionError,
    LifecycleActor,
    LifecycleStatus,
    ProcessingStatus,
    can_transition_db,
    can_transition_lifecycle,
    is_terminal_db,
    is_terminal_lifecycle,
    validate_db_transition,
    validate_lifecycle_transition,
)

__all__ = [
    "ALLOWED_DB_TRANSITIONS",
    "ALLOWED_LIFECYCLE_TRANSITIONS",
    "DbTicketStatus",
    "InvalidStateTransitionError",
    "LifecycleActor",
    "LifecycleStatus",
    "ProcessingStatus",
    "TERMINAL_DB_STATUSES",
    "TERMINAL_LIFECYCLE_STATUSES",
    "can_transition_db",
    "can_transition_lifecycle",
    "is_terminal_db",
    "is_terminal_lifecycle",
    "validate_db_transition",
    "validate_lifecycle_transition",
]
