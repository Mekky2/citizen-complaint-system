"""Add staff scoping columns on users and v1 MVP ticket fields.

Revision ID: 0003_staff_scoping_and_ticket_mvp_fields
Revises: 0002_seed_roles_and_taxonomy
Create Date: 2026-12-03
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0003_staff_scoping_tickets"
down_revision: str | None = "0002_seed_roles_and_taxonomy"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("department_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("users", sa.Column("team_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_users_department_id",
        "users",
        "departments",
        ["department_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_foreign_key(
        "fk_users_team_id",
        "users",
        "maintenance_teams",
        ["team_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("idx_users_department_id", "users", ["department_id"])

    op.add_column("tickets", sa.Column("ticket_code", sa.Text(), nullable=True))
    op.add_column(
        "tickets",
        sa.Column("needs_manual_review", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    op.add_column("tickets", sa.Column("decline_reason", sa.Text(), nullable=True))
    op.add_column(
        "tickets",
        sa.Column(
            "recommendations",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
    )
    op.add_column("tickets", sa.Column("completion_report", sa.Text(), nullable=True))
    op.add_column("tickets", sa.Column("rejection_note", sa.Text(), nullable=True))
    op.create_unique_constraint("uq_tickets_ticket_code", "tickets", ["ticket_code"])


def downgrade() -> None:
    op.drop_constraint("uq_tickets_ticket_code", "tickets", type_="unique")
    op.drop_column("tickets", "rejection_note")
    op.drop_column("tickets", "completion_report")
    op.drop_column("tickets", "recommendations")
    op.drop_column("tickets", "decline_reason")
    op.drop_column("tickets", "needs_manual_review")
    op.drop_column("tickets", "ticket_code")

    op.drop_index("idx_users_department_id", table_name="users")
    op.drop_constraint("fk_users_team_id", "users", type_="foreignkey")
    op.drop_constraint("fk_users_department_id", "users", type_="foreignkey")
    op.drop_column("users", "team_id")
    op.drop_column("users", "department_id")
