"""Unit tests for the pure ticket lifecycle state machine (app/domain/state_machine.py)."""

import pytest

from app.domain.state_machine import (
    DbTicketStatus,
    InvalidStateTransitionError,
    LifecycleActor,
    LifecycleStatus,
    can_transition_db,
    can_transition_lifecycle,
    is_terminal_db,
    is_terminal_lifecycle,
    validate_db_transition,
    validate_lifecycle_transition,
)


def test_lifecycle_happy_path_and_rework() -> None:
    assert validate_lifecycle_transition(None, LifecycleStatus.RECEIVED, actor=LifecycleActor.BACKEND) == LifecycleStatus.RECEIVED
    assert validate_lifecycle_transition(LifecycleStatus.RECEIVED, LifecycleStatus.PENDING, actor=LifecycleActor.ORCHESTRATOR) == LifecycleStatus.PENDING
    assert validate_lifecycle_transition(LifecycleStatus.PENDING, LifecycleStatus.APPROVED, actor=LifecycleActor.REVIEWER) == LifecycleStatus.APPROVED
    assert validate_lifecycle_transition(LifecycleStatus.APPROVED, LifecycleStatus.IN_PROGRESS, actor=LifecycleActor.REVIEWER) == LifecycleStatus.IN_PROGRESS
    assert validate_lifecycle_transition(LifecycleStatus.IN_PROGRESS, LifecycleStatus.VERIFYING, actor=LifecycleActor.MAINTENANCE) == LifecycleStatus.VERIFYING
    # Rework loop
    assert validate_lifecycle_transition(LifecycleStatus.VERIFYING, LifecycleStatus.IN_PROGRESS, actor=LifecycleActor.REVIEWER) == LifecycleStatus.IN_PROGRESS
    assert validate_lifecycle_transition(LifecycleStatus.IN_PROGRESS, LifecycleStatus.VERIFYING, actor=LifecycleActor.MAINTENANCE) == LifecycleStatus.VERIFYING
    assert validate_lifecycle_transition(LifecycleStatus.VERIFYING, LifecycleStatus.DONE, actor=LifecycleActor.REVIEWER) == LifecycleStatus.DONE


def test_lifecycle_rejects_invalid_transitions_and_wrong_actor() -> None:
    assert not can_transition_lifecycle(LifecycleStatus.RECEIVED, LifecycleStatus.DONE)
    assert not can_transition_lifecycle(LifecycleStatus.PENDING, LifecycleStatus.VERIFYING)
    assert not can_transition_lifecycle(LifecycleStatus.DONE, LifecycleStatus.IN_PROGRESS)

    with pytest.raises(InvalidStateTransitionError):
        validate_lifecycle_transition(LifecycleStatus.RECEIVED, LifecycleStatus.DONE)

    with pytest.raises(InvalidStateTransitionError):
        validate_lifecycle_transition(
            LifecycleStatus.PENDING,
            LifecycleStatus.APPROVED,
            actor=LifecycleActor.MAINTENANCE,
        )


def test_lifecycle_terminal_states() -> None:
    assert is_terminal_lifecycle(LifecycleStatus.DECLINED)
    assert is_terminal_lifecycle(LifecycleStatus.DISMISSED)
    assert is_terminal_lifecycle(LifecycleStatus.DONE)
    assert not is_terminal_lifecycle(LifecycleStatus.PENDING)
    assert not is_terminal_lifecycle(LifecycleStatus.VERIFYING)


def test_db_ticket_transitions() -> None:
    assert validate_db_transition(None, DbTicketStatus.SUBMITTED) == DbTicketStatus.SUBMITTED
    assert validate_db_transition(DbTicketStatus.SUBMITTED, DbTicketStatus.UNDER_AI_REVIEW) == DbTicketStatus.UNDER_AI_REVIEW
    assert validate_db_transition(DbTicketStatus.UNDER_AI_REVIEW, DbTicketStatus.AWAITING_APPROVAL) == DbTicketStatus.AWAITING_APPROVAL
    assert validate_db_transition(DbTicketStatus.AWAITING_APPROVAL, DbTicketStatus.ASSIGNED) == DbTicketStatus.ASSIGNED
    assert validate_db_transition(DbTicketStatus.ASSIGNED, DbTicketStatus.IN_PROGRESS) == DbTicketStatus.IN_PROGRESS
    assert validate_db_transition(DbTicketStatus.IN_PROGRESS, DbTicketStatus.PENDING_VERIFICATION) == DbTicketStatus.PENDING_VERIFICATION
    assert validate_db_transition(DbTicketStatus.PENDING_VERIFICATION, DbTicketStatus.ASSIGNED) == DbTicketStatus.ASSIGNED
    assert validate_db_transition(DbTicketStatus.PENDING_VERIFICATION, DbTicketStatus.COMPLETED) == DbTicketStatus.COMPLETED

    assert not can_transition_db(DbTicketStatus.SUBMITTED, DbTicketStatus.COMPLETED)
    assert not can_transition_db(DbTicketStatus.COMPLETED, DbTicketStatus.ASSIGNED)
    assert is_terminal_db(DbTicketStatus.COMPLETED)
    assert is_terminal_db(DbTicketStatus.REJECTED)
    assert is_terminal_db(DbTicketStatus.CANCELLED)
    assert not is_terminal_db(DbTicketStatus.ASSIGNED)
