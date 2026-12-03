"""Ticket, ticket media, and status history persistence repository."""

from __future__ import annotations

import uuid

from sqlalchemy.orm import Session, selectinload

from app.models.enums import Severity, TicketStatus
from app.models.ticket import Ticket, TicketMedia, TicketStatusHistory
from app.repositories.base import BaseRepository


class TicketRepository(BaseRepository[Ticket]):
    def __init__(self, db: Session) -> None:
        super().__init__(db, Ticket)

    def get_with_details(self, ticket_id: uuid.UUID) -> Ticket | None:
        return (
            self.db.query(Ticket)
            .options(selectinload(Ticket.media), selectinload(Ticket.status_history))
            .filter(Ticket.id == ticket_id)
            .first()
        )

    def get_for_department(
        self, ticket_id: uuid.UUID, department_id: uuid.UUID
    ) -> Ticket | None:
        """Server-side department-scoped ticket lookup for staff queries."""
        return (
            self.db.query(Ticket)
            .options(selectinload(Ticket.media), selectinload(Ticket.status_history))
            .filter(Ticket.id == ticket_id, Ticket.department_id == department_id)
            .first()
        )

    def list_filtered(
        self,
        *,
        citizen_id: uuid.UUID | None = None,
        department_id: uuid.UUID | None = None,
        status_filter: TicketStatus | None = None,
        severity_filter: Severity | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[Ticket], int]:
        query = self.db.query(Ticket)
        if citizen_id is not None:
            query = query.filter(Ticket.citizen_id == citizen_id)
        if department_id is not None:
            query = query.filter(Ticket.department_id == department_id)
        if status_filter is not None:
            query = query.filter(Ticket.status == status_filter)
        if severity_filter is not None:
            query = query.filter(Ticket.severity == severity_filter)
        total = query.count()
        rows = query.order_by(Ticket.created_at.desc()).limit(limit).offset(offset).all()
        return rows, total

    def list_for_department(
        self,
        department_id: uuid.UUID,
        *,
        status_filter: TicketStatus | None = None,
        severity_filter: Severity | None = None,
        exclude_submitted: bool = True,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[Ticket], int]:
        """Department-scoped queue query for reviewer/staff endpoints."""
        query = self.db.query(Ticket).filter(Ticket.department_id == department_id)
        if exclude_submitted:
            query = query.filter(Ticket.status != TicketStatus.submitted)
        if status_filter is not None:
            query = query.filter(Ticket.status == status_filter)
        if severity_filter is not None:
            query = query.filter(Ticket.severity == severity_filter)
        total = query.count()
        rows = query.order_by(Ticket.created_at.desc()).limit(limit).offset(offset).all()
        return rows, total

    def list_completed_similar_candidates(
        self, *, category_id: uuid.UUID | None = None, limit: int = 20
    ) -> list[Ticket]:
        query = self.db.query(Ticket).filter(Ticket.status == TicketStatus.completed)
        if category_id is not None:
            query = query.filter(Ticket.category_id == category_id)
        return query.order_by(Ticket.updated_at.desc()).limit(limit).all()

    def add_media(self, media: TicketMedia) -> TicketMedia:
        self.db.add(media)
        return media

    def get_media_by_id(self, media_id: uuid.UUID) -> TicketMedia | None:
        return self.db.query(TicketMedia).filter(TicketMedia.id == media_id).first()

    def add_status_history(self, history: TicketStatusHistory) -> TicketStatusHistory:
        self.db.add(history)
        return history
