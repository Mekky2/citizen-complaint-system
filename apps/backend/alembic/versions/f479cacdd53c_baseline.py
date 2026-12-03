"""Initial schema baseline — extensions, enums, 23 tables, indexes, and triggers.

Revision ID: f479cacdd53c
Revises:
Create Date: 2026-12-03
"""

from collections.abc import Sequence

import sqlalchemy as sa
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "f479cacdd53c"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_ENUM_DEFINITIONS: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "ticket_status_enum",
        (
            "submitted",
            "under_ai_review",
            "awaiting_approval",
            "assigned",
            "in_progress",
            "pending_verification",
            "completed",
            "rejected",
            "cancelled",
        ),
    ),
    ("severity_enum", ("low", "medium", "high", "critical")),
    ("media_type_enum", ("image", "video", "audio")),
    ("ai_run_status_enum", ("pending", "succeeded", "failed")),
    ("decision_action_enum", ("approve", "edit", "reject")),
    ("task_status_enum", ("assigned", "in_progress", "pending_verification", "completed")),
    ("verification_result_enum", ("pass", "fail")),
    ("notification_channel_enum", ("email", "sms", "push", "in_app")),
    ("ai_evidence_type_enum", ("LEGAL_EVIDENCE", "SIMILAR_CASE")),
    ("legal_source_type_enum", ("law", "regulation", "government_decision", "sop", "other")),
)

_UPDATED_AT_TABLES: tuple[str, ...] = (
    "users",
    "roles",
    "departments",
    "maintenance_teams",
    "categories",
    "tickets",
    "legal_knowledge_documents",
    "legal_knowledge_chunks",
    "ticket_embeddings",
    "ai_runs",
    "ai_recommendations",
    "maintenance_tasks",
)

_BTREE_INDEXES: tuple[tuple[str, str, list[str]], ...] = (
    ("idx_user_roles_role_id", "user_roles", ["role_id"]),
    ("idx_maintenance_teams_department_id", "maintenance_teams", ["department_id"]),
    ("idx_maintenance_team_members_user_id", "maintenance_team_members", ["user_id"]),
    ("idx_categories_default_department_id", "categories", ["default_department_id"]),
    ("idx_tickets_citizen_id", "tickets", ["citizen_id"]),
    ("idx_tickets_category_id", "tickets", ["category_id"]),
    ("idx_tickets_department_id", "tickets", ["department_id"]),
    ("idx_tickets_status", "tickets", ["status"]),
    ("idx_tickets_severity", "tickets", ["severity"]),
    ("idx_tickets_created_at", "tickets", ["created_at"]),
    ("idx_ticket_media_ticket_id", "ticket_media", ["ticket_id"]),
    ("idx_ticket_status_history_ticket_id", "ticket_status_history", ["ticket_id"]),
    ("idx_legal_knowledge_documents_department_id", "legal_knowledge_documents", ["department_id"]),
    ("idx_ai_runs_ticket_id", "ai_runs", ["ticket_id"]),
    ("idx_ai_tool_calls_ai_run_id", "ai_tool_calls", ["ai_run_id"]),
    ("idx_ai_recommendations_ticket_id", "ai_recommendations", ["ticket_id"]),
    ("idx_ai_evidence_recommendation_id", "ai_evidence", ["recommendation_id"]),
    ("idx_ai_evidence_knowledge_chunk_id", "ai_evidence", ["knowledge_chunk_id"]),
    ("idx_ai_evidence_cited_ticket_id", "ai_evidence", ["cited_ticket_id"]),
    ("idx_supervisor_decisions_ticket_id", "supervisor_decisions", ["ticket_id"]),
    ("idx_maintenance_tasks_ticket_id", "maintenance_tasks", ["ticket_id"]),
    ("idx_maintenance_tasks_team_id", "maintenance_tasks", ["team_id"]),
    ("idx_task_evidence_task_id", "task_evidence", ["task_id"]),
    ("idx_verifications_task_id", "verifications", ["task_id"]),
    ("idx_notifications_user_id", "notifications", ["user_id"]),
    ("idx_audit_logs_entity", "audit_logs", ["entity_type", "entity_id"]),
)


def _enum_col(name: str, values: tuple[str, ...]) -> postgresql.ENUM:
    return postgresql.ENUM(*values, name=name, create_type=False)


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto")
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    for enum_name, values in _ENUM_DEFINITIONS:
        quoted = ", ".join(f"'{v}'" for v in values)
        op.execute(
            f"DO $$ BEGIN "
            f"IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = '{enum_name}') THEN "
            f"CREATE TYPE {enum_name} AS ENUM ({quoted}); "
            f"END IF; END $$"
        )

    ticket_status_enum = _enum_col("ticket_status_enum", _ENUM_DEFINITIONS[0][1])
    severity_enum = _enum_col("severity_enum", _ENUM_DEFINITIONS[1][1])
    media_type_enum = _enum_col("media_type_enum", _ENUM_DEFINITIONS[2][1])
    ai_run_status_enum = _enum_col("ai_run_status_enum", _ENUM_DEFINITIONS[3][1])
    decision_action_enum = _enum_col("decision_action_enum", _ENUM_DEFINITIONS[4][1])
    task_status_enum = _enum_col("task_status_enum", _ENUM_DEFINITIONS[5][1])
    verification_result_enum = _enum_col("verification_result_enum", _ENUM_DEFINITIONS[6][1])
    notification_channel_enum = _enum_col("notification_channel_enum", _ENUM_DEFINITIONS[7][1])
    ai_evidence_type_enum = _enum_col("ai_evidence_type_enum", _ENUM_DEFINITIONS[8][1])
    legal_source_type_enum = _enum_col("legal_source_type_enum", _ENUM_DEFINITIONS[9][1])

    op.create_table(
        "users",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=True, unique=True),
        sa.Column("phone", sa.Text(), nullable=True, unique=True),
        sa.Column("national_id", sa.Text(), nullable=True, unique=True),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("deactivated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint(
            "national_id IS NULL OR national_id ~ '^[0-9]{14}$'",
            name="users_national_id_format_check",
        ),
        sa.CheckConstraint(
            "phone IS NULL OR phone ~ '^01[0125][0-9]{8}$'",
            name="users_phone_format_check",
        ),
    )

    op.create_table(
        "roles",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("name", sa.Text(), nullable=False, unique=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "user_roles",
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "role_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("roles.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "departments",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("name", sa.Text(), nullable=False, unique=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "maintenance_teams",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "department_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("departments.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.UniqueConstraint("department_id", "name", name="maintenance_teams_dept_name_unique"),
    )

    op.create_table(
        "maintenance_team_members",
        sa.Column(
            "team_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("maintenance_teams.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "categories",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("name", sa.Text(), nullable=False, unique=True),
        sa.Column(
            "default_department_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("departments.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "tickets",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "citizen_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "category_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("categories.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column(
            "department_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("departments.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column("severity", severity_enum, nullable=True),
        sa.Column(
            "status",
            ticket_status_enum,
            nullable=False,
            server_default=sa.text("'submitted'"),
        ),
        sa.Column("title", sa.Text(), nullable=True),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lng", sa.Float(), nullable=False),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("governorate", sa.Text(), nullable=True),
        sa.Column("city", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("lat BETWEEN -90 AND 90", name="tickets_lat_check"),
        sa.CheckConstraint("lng BETWEEN -180 AND 180", name="tickets_lng_check"),
    )

    op.create_table(
        "ticket_media",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "ticket_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tickets.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("type", media_type_enum, nullable=False),
        sa.Column("url", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "ticket_status_history",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "ticket_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tickets.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("from_status", ticket_status_enum, nullable=True),
        sa.Column("to_status", ticket_status_enum, nullable=False),
        sa.Column(
            "changed_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "legal_knowledge_documents",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("source_type", legal_source_type_enum, nullable=False),
        sa.Column("reference_number", sa.Text(), nullable=True),
        sa.Column(
            "department_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("departments.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("published_date", sa.Date(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "legal_knowledge_chunks",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "document_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("legal_knowledge_documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("chunk_index", sa.Integer(), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("token_count", sa.Integer(), nullable=True),
        sa.Column("embedding", Vector(), nullable=True),
        sa.Column("embedding_model", sa.Text(), nullable=True),
        sa.Column("embedding_dim", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.UniqueConstraint(
            "document_id", "chunk_index", name="legal_knowledge_chunks_doc_chunk_unique"
        ),
        sa.CheckConstraint(
            "embedding IS NULL OR embedding_dim IS NULL OR vector_dims(embedding) = embedding_dim",
            name="legal_knowledge_chunks_dim_check",
        ),
    )

    op.create_table(
        "ticket_embeddings",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "ticket_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tickets.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column("content_hash", sa.Text(), nullable=False),
        sa.Column("embedding", Vector(), nullable=True),
        sa.Column("embedding_model", sa.Text(), nullable=True),
        sa.Column("embedding_dim", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint(
            "embedding IS NULL OR embedding_dim IS NULL OR vector_dims(embedding) = embedding_dim",
            name="ticket_embeddings_dim_check",
        ),
    )

    op.create_table(
        "ai_runs",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "ticket_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tickets.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "status",
            ai_run_status_enum,
            nullable=False,
            server_default=sa.text("'pending'"),
        ),
        sa.Column("model_provider", sa.Text(), nullable=True),
        sa.Column("model_name", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "ai_tool_calls",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "ai_run_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("ai_runs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("tool_name", sa.Text(), nullable=False),
        sa.Column("input", postgresql.JSONB(), nullable=False),
        sa.Column("output", postgresql.JSONB(), nullable=True),
        sa.Column("status", sa.Text(), nullable=True),
        sa.Column("duration_ms", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "ai_recommendations",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "ai_run_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("ai_runs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "ticket_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tickets.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "category_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("categories.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column("severity", severity_enum, nullable=True),
        sa.Column(
            "department_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("departments.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column("confidence", sa.Numeric(4, 3), nullable=True),
        sa.Column("explanation", sa.Text(), nullable=True),
        sa.Column("factors", postgresql.JSONB(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint(
            "confidence IS NULL OR (confidence >= 0 AND confidence <= 1)",
            name="ai_recommendations_confidence_check",
        ),
    )

    op.create_table(
        "ai_evidence",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "recommendation_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("ai_recommendations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("evidence_type", ai_evidence_type_enum, nullable=False),
        sa.Column(
            "knowledge_chunk_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("legal_knowledge_chunks.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column(
            "cited_ticket_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tickets.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column("snippet", sa.Text(), nullable=True),
        sa.Column("similarity_score", sa.Numeric(5, 4), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint(
            "(evidence_type = 'LEGAL_EVIDENCE' AND knowledge_chunk_id IS NOT NULL AND cited_ticket_id IS NULL) "
            "OR (evidence_type = 'SIMILAR_CASE' AND cited_ticket_id IS NOT NULL AND knowledge_chunk_id IS NULL)",
            name="ai_evidence_type_source_check",
        ),
        sa.CheckConstraint(
            "similarity_score IS NULL OR (similarity_score >= 0 AND similarity_score <= 1)",
            name="ai_evidence_similarity_check",
        ),
    )

    op.create_table(
        "supervisor_decisions",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "ticket_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tickets.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "recommendation_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("ai_recommendations.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column(
            "supervisor_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("action", decision_action_enum, nullable=False),
        sa.Column("changed_fields", postgresql.JSONB(), nullable=True),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "maintenance_tasks",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "ticket_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tickets.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "team_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("maintenance_teams.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "assigned_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "attempt_number",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("1"),
        ),
        sa.Column(
            "status",
            task_status_enum,
            nullable=False,
            server_default=sa.text("'assigned'"),
        ),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column(
            "assigned_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.UniqueConstraint(
            "ticket_id", "attempt_number", name="maintenance_tasks_ticket_attempt_unique"
        ),
        sa.CheckConstraint("attempt_number >= 1", name="maintenance_tasks_attempt_positive_check"),
    )

    op.create_table(
        "task_evidence",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "task_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("maintenance_tasks.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("type", media_type_enum, nullable=False),
        sa.Column(
            "stage",
            sa.Text(),
            nullable=False,
            server_default=sa.text("'after'"),
        ),
        sa.Column("url", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("stage IN ('progress', 'after')", name="task_evidence_stage_check"),
    )

    op.create_table(
        "verifications",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "task_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("maintenance_tasks.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "verifier_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("result", verification_result_enum, nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "notifications",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "ticket_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tickets.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column("channel", notification_channel_enum, nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("body", sa.Text(), nullable=True),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_table(
        "audit_logs",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "actor_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("action", sa.Text(), nullable=False),
        sa.Column("entity_type", sa.Text(), nullable=False),
        sa.Column("entity_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("before", postgresql.JSONB(), nullable=True),
        sa.Column("after", postgresql.JSONB(), nullable=True),
        sa.Column("ip_address", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    for index_name, table_name, columns in _BTREE_INDEXES:
        op.create_index(index_name, table_name, columns, unique=False)

    op.execute(
        """
        CREATE OR REPLACE FUNCTION set_updated_at()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = now();
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql
        """
    )

    for table_name in _UPDATED_AT_TABLES:
        op.execute(
            f"CREATE TRIGGER trg_{table_name}_set_updated_at "
            f"BEFORE UPDATE ON {table_name} "
            f"FOR EACH ROW EXECUTE FUNCTION set_updated_at()"
        )


def downgrade() -> None:
    for table_name in reversed(_UPDATED_AT_TABLES):
        op.execute(f"DROP TRIGGER IF EXISTS trg_{table_name}_set_updated_at ON {table_name}")

    op.execute("DROP FUNCTION IF EXISTS set_updated_at()")

    for index_name, table_name, _columns in reversed(_BTREE_INDEXES):
        op.drop_index(index_name, table_name=table_name)

    for table_name in (
        "audit_logs",
        "notifications",
        "verifications",
        "task_evidence",
        "maintenance_tasks",
        "supervisor_decisions",
        "ai_evidence",
        "ai_recommendations",
        "ai_tool_calls",
        "ai_runs",
        "ticket_embeddings",
        "legal_knowledge_chunks",
        "legal_knowledge_documents",
        "ticket_status_history",
        "ticket_media",
        "tickets",
        "categories",
        "maintenance_team_members",
        "maintenance_teams",
        "departments",
        "user_roles",
        "roles",
        "users",
    ):
        op.drop_table(table_name)

    for enum_name, _values in reversed(_ENUM_DEFINITIONS):
        op.execute(f"DROP TYPE IF EXISTS {enum_name}")
