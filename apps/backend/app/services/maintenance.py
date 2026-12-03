"""
Business logic for /api/v1/maintenance: teams, team membership, task
assignment (including rework attempts), task status updates, and task
evidence.
"""

import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.enums import TaskStatus, TicketStatus
from app.models.maintenance import MaintenanceTask, TaskEvidence
from app.models.org import MaintenanceTeam, MaintenanceTeamMember
from app.repositories.maintenance import MaintenanceTaskRepository, MaintenanceTeamRepository
from app.schemas.maintenance import (
    MaintenanceTaskCreateIn,
    MaintenanceTeamCreateIn,
    TaskEvidenceCreateIn,
)
from app.services.common import get_user_role, write_audit_log
from app.services.tickets import get_ticket, transition_ticket_status

TECHNICIAN_ROLE_NAME = "technician"
_TASK_OVERSIGHT_ROLES = ("admin", "supervisor")


def _assert_can_access_task(
    db: Session,
    task: MaintenanceTask,
    *,
    actor_id: uuid.UUID,
    actor_role: str,
) -> None:
    """Enforce that technicians can only access/update tasks assigned to their teams."""
    if actor_role in _TASK_OVERSIGHT_ROLES:
        return

    if actor_role == TECHNICIAN_ROLE_NAME:
        if not MaintenanceTeamRepository(db).is_team_member(task.team_id, actor_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not a member of the maintenance team assigned to this task",
            )
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Not authorized for this task",
    )


def create_team(
    db: Session,
    payload: MaintenanceTeamCreateIn,
    *,
    actor_id: uuid.UUID,
) -> MaintenanceTeam:
    team_repo = MaintenanceTeamRepository(db)
    team = MaintenanceTeam(
        department_id=payload.department_id,
        name=payload.name,
    )
    team_repo.add(team)
    team_repo.flush()

    write_audit_log(
        db,
        actor_id=actor_id,
        action="create_maintenance_team",
        entity_type="maintenance_team",
        entity_id=team.id,
    )

    db.commit()
    db.refresh(team)
    return team


def list_teams(
    db: Session,
    *,
    department_id: uuid.UUID | None,
) -> list[MaintenanceTeam]:
    return MaintenanceTeamRepository(db).list_teams(department_id=department_id)


def list_team_members(
    db: Session,
    team_id: uuid.UUID,
) -> list[dict]:
    team_repo = MaintenanceTeamRepository(db)
    if team_repo.get_by_id(team_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Maintenance team not found",
        )

    users = team_repo.list_team_members(team_id)
    return [
        {
            "user_id": user.id,
            "name": user.name,
            "email": user.email,
            "phone": user.phone,
            "created_at": user.created_at,
        }
        for user in users
    ]


def add_team_member(
    db: Session,
    team_id: uuid.UUID,
    user_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
) -> MaintenanceTeamMember:
    team_repo = MaintenanceTeamRepository(db)
    if team_repo.get_by_id(team_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Maintenance team not found",
        )

    role = get_user_role(db, user_id)
    if role != TECHNICIAN_ROLE_NAME:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only users with the 'technician' role can be added to a maintenance team",
        )

    if team_repo.is_team_member(team_id, user_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User is already a member of this team",
        )

    member = team_repo.add_member(team_id, user_id)
    write_audit_log(
        db,
        actor_id=actor_id,
        action="add_team_member",
        entity_type="maintenance_team",
        entity_id=team_id,
        after={"user_id": str(user_id)},
    )

    db.commit()
    db.refresh(member)
    return member


def create_maintenance_task(
    db: Session,
    ticket_id: uuid.UUID,
    payload: MaintenanceTaskCreateIn,
    *,
    assigned_by: uuid.UUID,
) -> MaintenanceTask:
    ticket = get_ticket(db, ticket_id)
    if ticket.status != TicketStatus.assigned:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ticket is '{ticket.status.value}', not 'assigned' — cannot assign a maintenance task",
        )

    if MaintenanceTeamRepository(db).get_by_id(payload.team_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Maintenance team not found",
        )

    task_repo = MaintenanceTaskRepository(db)
    next_attempt = task_repo.next_attempt_number(ticket_id)

    task = MaintenanceTask(
        ticket_id=ticket_id,
        team_id=payload.team_id,
        assigned_by=assigned_by,
        attempt_number=next_attempt,
        notes=payload.notes,
    )
    task_repo.add(task)

    transition_ticket_status(
        db,
        ticket,
        to_status=TicketStatus.in_progress,
        changed_by=assigned_by,
        reason=f"Maintenance task created (attempt {next_attempt})",
    )

    write_audit_log(
        db,
        actor_id=assigned_by,
        action="create_maintenance_task",
        entity_type="ticket",
        entity_id=ticket_id,
        after={
            "team_id": str(payload.team_id),
            "attempt_number": next_attempt,
        },
    )

    db.commit()
    db.refresh(task)
    return task


def list_tasks_for_ticket(
    db: Session,
    ticket_id: uuid.UUID,
) -> list[MaintenanceTask]:
    return MaintenanceTaskRepository(db).list_for_ticket(ticket_id)


def list_tasks_for_user_teams(
    db: Session,
    user_id: uuid.UUID,
) -> list[MaintenanceTask]:
    return MaintenanceTaskRepository(db).list_for_user_teams(user_id)


def add_task_evidence(
    db: Session,
    task_id: uuid.UUID,
    payload: TaskEvidenceCreateIn,
    *,
    actor_id: uuid.UUID,
    actor_role: str,
) -> TaskEvidence:
    task_repo = MaintenanceTaskRepository(db)
    task = task_repo.get_by_id(task_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Maintenance task not found",
        )

    _assert_can_access_task(db, task, actor_id=actor_id, actor_role=actor_role)

    evidence = TaskEvidence(
        task_id=task.id,
        type=payload.type,
        stage=payload.stage,
        url=payload.url,
    )
    task_repo.add_evidence(evidence)

    write_audit_log(
        db,
        actor_id=actor_id,
        action="add_task_evidence",
        entity_type="maintenance_task",
        entity_id=task.id,
        after={
            "stage": payload.stage,
            "url": payload.url,
        },
    )

    db.commit()
    db.refresh(evidence)
    return evidence


def list_task_evidence(
    db: Session,
    task_id: uuid.UUID,
    *,
    actor_id: uuid.UUID,
    actor_role: str,
) -> list[TaskEvidence]:
    task_repo = MaintenanceTaskRepository(db)
    task = task_repo.get_by_id(task_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Maintenance task not found",
        )

    _assert_can_access_task(db, task, actor_id=actor_id, actor_role=actor_role)
    return task_repo.list_evidence(task_id)


def update_task_status(
    db: Session,
    task_id: uuid.UUID,
    new_status: TaskStatus,
    notes: str | None,
    *,
    actor_id: uuid.UUID,
    actor_role: str,
) -> MaintenanceTask:
    task_repo = MaintenanceTaskRepository(db)
    task = task_repo.get_by_id(task_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Maintenance task not found",
        )

    _assert_can_access_task(db, task, actor_id=actor_id, actor_role=actor_role)

    task.status = new_status
    if notes is not None:
        task.notes = notes
    if new_status == TaskStatus.in_progress and task.started_at is None:
        task.started_at = datetime.now(UTC)
    if new_status == TaskStatus.pending_verification:
        task.completed_at = datetime.now(UTC)

    ticket = get_ticket(db, task.ticket_id)
    status_map = {
        TaskStatus.in_progress: TicketStatus.in_progress,
        TaskStatus.pending_verification: TicketStatus.pending_verification,
    }
    if new_status in status_map:
        transition_ticket_status(
            db,
            ticket,
            to_status=status_map[new_status],
            changed_by=actor_id,
            reason=f"Maintenance task status -> {new_status.value}",
        )

    write_audit_log(
        db,
        actor_id=actor_id,
        action="update_task_status",
        entity_type="maintenance_task",
        entity_id=task.id,
        after={"status": new_status.value},
    )

    db.commit()
    db.refresh(task)
    return task
