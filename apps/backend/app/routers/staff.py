"""Staff & maintenance API routes (/api/v1/staff/*) matching @ccs/core/routing."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies.auth import CurrentUser, require_role
from app.domain.types import SeverityLevel, TicketLifecycleStatus
from app.schemas.staff import (
    AssignTeamIn,
    CompleteTaskIn,
    OverrideTriageIn,
    QueueStatsOut,
    RejectProofIn,
    StaffMaintenanceTaskOut,
    StaffMaintenanceTeamOut,
    StaffUserProfileOut,
    TicketDetailOut,
    TicketSummaryOut,
)
from app.services import staff as staff_service

router = APIRouter(prefix="/api/v1/staff", tags=["staff"])

TicketIdPath = Annotated[str, Path(min_length=1, max_length=64)]


@router.get("/me", response_model=StaffUserProfileOut)
def get_me(
    current_user: CurrentUser = Depends(
        require_role("reviewer", "maintenance", "admin", "super_admin")
    ),
) -> StaffUserProfileOut:
    return staff_service.get_staff_profile(current_user)


@router.get("/tickets/stats", response_model=QueueStatsOut)
def get_ticket_stats(
    current_user: CurrentUser = Depends(require_role("reviewer", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> QueueStatsOut:
    return staff_service.get_queue_stats(db, current_user)


@router.get("/tickets", response_model=list[TicketSummaryOut])
def list_tickets(
    status: TicketLifecycleStatus | None = Query(default=None),
    severity: SeverityLevel | None = Query(default=None),
    current_user: CurrentUser = Depends(require_role("reviewer", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> list[TicketSummaryOut]:
    return staff_service.list_queue_tickets(
        db,
        current_user,
        status_filter=status,
        severity_filter=severity,
    )


@router.get("/tickets/{ticket_id}", response_model=TicketDetailOut)
def get_ticket_detail(
    ticket_id: TicketIdPath,
    current_user: CurrentUser = Depends(require_role("reviewer", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return staff_service.get_staff_ticket_detail(db, current_user, ticket_id)


@router.get("/teams", response_model=list[StaffMaintenanceTeamOut])
def list_teams(
    current_user: CurrentUser = Depends(
        require_role("reviewer", "maintenance", "admin", "super_admin")
    ),
    db: Session = Depends(get_db),
) -> list[StaffMaintenanceTeamOut]:
    return staff_service.list_department_teams(db, current_user)


@router.patch("/tickets/{ticket_id}/triage", response_model=TicketDetailOut)
def override_triage(
    ticket_id: TicketIdPath,
    payload: OverrideTriageIn,
    current_user: CurrentUser = Depends(require_role("reviewer", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return staff_service.override_triage(db, current_user, ticket_id, payload)


@router.post("/tickets/{ticket_id}/approve", response_model=TicketDetailOut)
def approve_ticket(
    ticket_id: TicketIdPath,
    current_user: CurrentUser = Depends(require_role("reviewer", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return staff_service.approve_ticket(db, current_user, ticket_id)


@router.post("/tickets/{ticket_id}/dismiss", response_model=TicketDetailOut)
def dismiss_ticket(
    ticket_id: TicketIdPath,
    current_user: CurrentUser = Depends(require_role("reviewer", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return staff_service.dismiss_ticket(db, current_user, ticket_id)


@router.post("/tickets/{ticket_id}/assign", response_model=TicketDetailOut)
def assign_team(
    ticket_id: TicketIdPath,
    payload: AssignTeamIn,
    current_user: CurrentUser = Depends(require_role("reviewer", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return staff_service.assign_team(db, current_user, ticket_id, payload)


@router.post("/tickets/{ticket_id}/verify/confirm", response_model=TicketDetailOut)
def verify_confirm(
    ticket_id: TicketIdPath,
    current_user: CurrentUser = Depends(require_role("reviewer", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return staff_service.verify_confirm(db, current_user, ticket_id)


@router.post("/tickets/{ticket_id}/verify/reject", response_model=TicketDetailOut)
def verify_reject(
    ticket_id: TicketIdPath,
    payload: RejectProofIn,
    current_user: CurrentUser = Depends(require_role("reviewer", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> TicketDetailOut:
    return staff_service.verify_reject(db, current_user, ticket_id, payload)


@router.get("/maintenance/tasks", response_model=list[StaffMaintenanceTaskOut])
def list_maintenance_tasks(
    current_user: CurrentUser = Depends(require_role("maintenance", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> list[StaffMaintenanceTaskOut]:
    return staff_service.list_maintenance_tasks(db, current_user)


@router.post(
    "/maintenance/tasks/{ticket_id}/complete",
    response_model=StaffMaintenanceTaskOut,
)
def complete_maintenance_task(
    ticket_id: TicketIdPath,
    payload: CompleteTaskIn,
    current_user: CurrentUser = Depends(require_role("maintenance", "admin", "super_admin")),
    db: Session = Depends(get_db),
) -> StaffMaintenanceTaskOut:
    return staff_service.complete_maintenance_task(db, current_user, ticket_id, payload)
