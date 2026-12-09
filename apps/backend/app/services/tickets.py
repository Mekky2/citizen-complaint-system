"""
Business logic for /api/v1/tickets: creation, media, reads, and the one
status-transition helper every other service (supervisor, maintenance,
verification, ai) composes into its own transaction.
"""

import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.domain.state_machine import InvalidStateTransitionError, validate_db_transition
from app.models.enums import TicketStatus
from app.models.ticket import Ticket, TicketMedia, TicketStatusHistory
from app.repositories.tickets import TicketRepository
from app.schemas.ticket import TicketCreateIn, TicketMediaCreateIn
from app.services.common import write_audit_log
from app.services.ticket_codes import resolve_ticket_by_identifier


def create_ticket(db: Session, payload: TicketCreateIn, *, citizen_id: uuid.UUID) -> Ticket:
    repo = TicketRepository(db)
    validate_db_transition(None, TicketStatus.submitted)

    ticket = Ticket(
        citizen_id=citizen_id,
        category_id=payload.category_id,
        title=payload.title,
        description=payload.description,
        lat=payload.lat,
        lng=payload.lng,
        address=payload.address,
        governorate=payload.governorate,
        city=payload.city,
    )
    repo.add(ticket)
    repo.flush()

    repo.add_status_history(
        TicketStatusHistory(
            ticket_id=ticket.id,
            from_status=None,
            to_status=TicketStatus.submitted,
            changed_by=citizen_id,
            reason="Ticket created",
        )
    )
    write_audit_log(
        db, actor_id=citizen_id, action="create_ticket", entity_type="ticket", entity_id=ticket.id
    )

    db.commit()
    db.refresh(ticket)
    return ticket


def get_ticket(db: Session, ticket_id: uuid.UUID, *, with_details: bool = False) -> Ticket:
    repo = TicketRepository(db)
    ticket = repo.get_with_details(ticket_id) if with_details else repo.get_by_id(ticket_id)
    if ticket is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")
    return ticket


def get_ticket_by_identifier(
    db: Session, identifier: str, *, with_details: bool = False
) -> Ticket:
    """Resolve an 8-char ticket code or a UUID string to a ticket row."""
    ticket = resolve_ticket_by_identifier(db, identifier, with_details=with_details)
    if ticket is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")
    return ticket


def list_tickets(
    db: Session,
    *,
    citizen_id: uuid.UUID | None,
    status_filter: TicketStatus | None,
    limit: int,
    offset: int,
) -> tuple[list[Ticket], int]:
    return TicketRepository(db).list_filtered(
        citizen_id=citizen_id,
        status_filter=status_filter,
        limit=limit,
        offset=offset,
    )


def add_ticket_media(
    db: Session,
    ticket_id: uuid.UUID,
    payload: TicketMediaCreateIn,
    *,
    actor_id: uuid.UUID,
    media_id: uuid.UUID | None = None,
) -> TicketMedia:
    ticket = get_ticket(db, ticket_id)
    media = TicketMedia(
        id=media_id,
        ticket_id=ticket.id,
        type=payload.type,
        url=payload.url,
    )
    TicketRepository(db).add_media(media)
    write_audit_log(
        db,
        actor_id=actor_id,
        action="add_ticket_media",
        entity_type="ticket",
        entity_id=ticket.id,
        after={"media_type": payload.type.value, "url": payload.url},
    )
    db.commit()
    db.refresh(media)
    return media


def transition_ticket_status(
    db: Session,
    ticket: Ticket,
    *,
    to_status: TicketStatus,
    changed_by: uuid.UUID | None,
    reason: str | None = None,
) -> Ticket:
    """
    The single place a ticket's status field changes. Validates the transition
    against the pure domain state machine and appends TicketStatusHistory inside
    the caller's transaction.
    """
    from_status = ticket.status
    try:
        validate_db_transition(from_status, to_status)
    except InvalidStateTransitionError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

    ticket.status = to_status
    TicketRepository(db).add_status_history(
        TicketStatusHistory(
            ticket_id=ticket.id,
            from_status=from_status,
            to_status=to_status,
            changed_by=changed_by,
            reason=reason,
        )
    )
    return ticket
