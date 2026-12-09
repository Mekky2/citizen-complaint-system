"""Models for: tickets, ticket_media, ticket_status_history (database/init/03_tables.sql, section 3)."""

import uuid

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.domain.types import generate_ticket_code
from app.models.enums import MediaType, Severity, TicketStatus, pg_enum
from app.models.mixins import TimestampMixin, UpdatedAtMixin, UUIDPKMixin


class Ticket(Base, UUIDPKMixin, TimestampMixin, UpdatedAtMixin):
    __tablename__ = "tickets"
    __table_args__ = (
        CheckConstraint("lat BETWEEN -90 AND 90", name="tickets_lat_check"),
        CheckConstraint("lng BETWEEN -180 AND 180", name="tickets_lng_check"),
        CheckConstraint(
            "ticket_code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$'",
            name="ck_tickets_ticket_code_format",
        ),
        Index("idx_tickets_citizen_id", "citizen_id"),
        Index("idx_tickets_category_id", "category_id"),
        Index("idx_tickets_department_id", "department_id"),
        Index("idx_tickets_status", "status"),
        Index("idx_tickets_severity", "severity"),
        Index("idx_tickets_created_at", "created_at"),
    )

    citizen_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    category_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("categories.id", ondelete="RESTRICT")
    )
    department_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT")
    )
    severity: Mapped[Severity | None] = mapped_column(pg_enum(Severity, "severity_enum"))
    status: Mapped[TicketStatus] = mapped_column(
        pg_enum(TicketStatus, "ticket_status_enum"),
        nullable=False,
        server_default=text("'submitted'"),
    )
    title: Mapped[str | None] = mapped_column(Text)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    lat: Mapped[float] = mapped_column(nullable=False)
    lng: Mapped[float] = mapped_column(nullable=False)
    address: Mapped[str | None] = mapped_column(Text)
    governorate: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(Text)
    ticket_code: Mapped[str] = mapped_column(
        Text, unique=True, nullable=False, default=generate_ticket_code
    )
    needs_manual_review: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )
    decline_reason: Mapped[str | None] = mapped_column(Text)
    recommendations: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    completion_report: Mapped[str | None] = mapped_column(Text)
    rejection_note: Mapped[str | None] = mapped_column(Text)

    media: Mapped[list["TicketMedia"]] = relationship(back_populates="ticket")
    status_history: Mapped[list["TicketStatusHistory"]] = relationship(back_populates="ticket")


class TicketMedia(Base, UUIDPKMixin, TimestampMixin):
    __tablename__ = "ticket_media"
    __table_args__ = (Index("idx_ticket_media_ticket_id", "ticket_id"),)

    ticket_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tickets.id", ondelete="CASCADE"), nullable=False
    )
    type: Mapped[MediaType] = mapped_column(pg_enum(MediaType, "media_type_enum"), nullable=False)
    url: Mapped[str] = mapped_column(Text, nullable=False)

    ticket: Mapped["Ticket"] = relationship(back_populates="media")


class TicketStatusHistory(Base, UUIDPKMixin, TimestampMixin):
    __tablename__ = "ticket_status_history"
    __table_args__ = (Index("idx_ticket_status_history_ticket_id", "ticket_id"),)

    ticket_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tickets.id", ondelete="CASCADE"), nullable=False
    )
    from_status: Mapped[TicketStatus | None] = mapped_column(
        pg_enum(TicketStatus, "ticket_status_enum")
    )
    to_status: Mapped[TicketStatus] = mapped_column(
        pg_enum(TicketStatus, "ticket_status_enum"), nullable=False
    )
    changed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reason: Mapped[str | None] = mapped_column(Text)

    ticket: Mapped["Ticket"] = relationship(back_populates="status_history")
