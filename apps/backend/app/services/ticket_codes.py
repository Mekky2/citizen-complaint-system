"""Ticket code generation and identifier -> Ticket resolution."""

from __future__ import annotations

import re
import secrets
import uuid
from typing import Final

from sqlalchemy.orm import Session, selectinload

from app.domain.types import TICKET_CODE_ALPHABET, TICKET_CODE_REGEX
from app.models.ticket import Ticket

TICKET_CODE_RE: Final[re.Pattern[str]] = TICKET_CODE_REGEX


def generate_ticket_code() -> str:
    return "".join(secrets.choice(TICKET_CODE_ALPHABET) for _ in range(8))


def resolve_ticket_by_identifier(
    db: Session,
    identifier: str,
    *,
    with_details: bool = False,
) -> Ticket | None:
    cleaned = identifier.strip()
    if not cleaned:
        return None
    query = db.query(Ticket)
    if with_details:
        query = query.options(
            selectinload(Ticket.media),
            selectinload(Ticket.status_history),
        )
    try:
        parsed_uuid = uuid.UUID(cleaned)
    except ValueError:
        return query.filter(Ticket.ticket_code == cleaned.upper()).first()
    return query.filter(Ticket.id == parsed_uuid).first()


def resolve_ticket_code(ticket: Ticket) -> str:
    """Return a valid 8-char TicketId string even for legacy rows lacking ticket_code."""
    if ticket.ticket_code and TICKET_CODE_RE.match(ticket.ticket_code):
        return ticket.ticket_code
    if ticket.title and TICKET_CODE_RE.match(ticket.title):
        return ticket.title
    raw = str(ticket.id).replace("-", "").upper()
    chars: list[str] = []
    for ch in raw:
        idx = int(ch, 16) % len(TICKET_CODE_ALPHABET)
        chars.append(TICKET_CODE_ALPHABET[idx])
        if len(chars) == 8:
            break
    return "".join(chars)
