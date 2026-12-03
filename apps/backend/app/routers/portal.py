"""Public citizen portal routes: /api/v1/departments, /api/v1/complaints, /api/v1/tracking."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Path, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.schemas.portal import (
    CreateComplaintIn,
    CreateComplaintOut,
    DepartmentOptionOut,
    TrackingResponseOut,
)
from app.services import portal as portal_service

router = APIRouter(prefix="/api/v1", tags=["portal"])


TicketIdPath = Annotated[str, Path(min_length=1, max_length=64)]


@router.get("/departments", response_model=list[DepartmentOptionOut])
def list_departments(db: Session = Depends(get_db)) -> list[DepartmentOptionOut]:
    return portal_service.list_departments(db)


@router.post(
    "/complaints",
    response_model=CreateComplaintOut,
    status_code=status.HTTP_201_CREATED,
)
def submit_complaint(
    payload: CreateComplaintIn,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> CreateComplaintOut:
    return portal_service.submit_complaint(db, payload, background_tasks=background_tasks)


@router.get("/tracking/{ticket_id}", response_model=TrackingResponseOut)
def track_ticket(
    ticket_id: TicketIdPath,
    db: Session = Depends(get_db),
) -> TrackingResponseOut:
    return portal_service.track_ticket(db, ticket_id)
