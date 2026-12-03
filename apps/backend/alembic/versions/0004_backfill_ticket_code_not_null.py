"""Backfill tickets.ticket_code and enforce NOT NULL + 8-char TicketCode CHECK constraint.

Revision ID: 0004_ticket_code_not_null
Revises: 0003_staff_scoping_tickets
Create Date: 2026-12-03
"""

from __future__ import annotations

import re
import secrets
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0004_ticket_code_not_null"
down_revision: str | None = "0003_staff_scoping_tickets"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
_CODE_RE = re.compile(r"^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$")


def _synthesize_code(ticket_id: object, used: set[str]) -> str:
    raw = str(ticket_id).replace("-", "").upper()
    candidate = "".join(_ALPHABET[int(ch, 16) % len(_ALPHABET)] for ch in raw[:8])
    while not _CODE_RE.match(candidate) or candidate in used:
        candidate = "".join(secrets.choice(_ALPHABET) for _ in range(8))
    used.add(candidate)
    return candidate


def upgrade() -> None:
    bind = op.get_bind()
    rows = bind.execute(sa.text("SELECT id, ticket_code, title FROM tickets")).fetchall()

    used_codes: set[str] = set()
    for _, existing_code, _ in rows:
        if isinstance(existing_code, str) and _CODE_RE.match(existing_code):
            used_codes.add(existing_code)

    for row_id, existing_code, existing_title in rows:
        if isinstance(existing_code, str) and _CODE_RE.match(existing_code):
            continue
        if (
            isinstance(existing_title, str)
            and _CODE_RE.match(existing_title)
            and existing_title not in used_codes
        ):
            new_code = existing_title
            used_codes.add(new_code)
        else:
            new_code = _synthesize_code(row_id, used_codes)
        bind.execute(
            sa.text("UPDATE tickets SET ticket_code = :code WHERE id = :id"),
            {"code": new_code, "id": row_id},
        )

    op.alter_column("tickets", "ticket_code", existing_type=sa.Text(), nullable=False)
    op.create_check_constraint(
        "ck_tickets_ticket_code_format",
        "tickets",
        "ticket_code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$'",
    )


def downgrade() -> None:
    op.drop_constraint("ck_tickets_ticket_code_format", "tickets", type_="check")
    op.alter_column("tickets", "ticket_code", existing_type=sa.Text(), nullable=True)

