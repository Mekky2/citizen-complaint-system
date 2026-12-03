"""Pydantic v2 hardened schemas for /api/v1/chat and legacy in-memory chat ticket routes."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from app.domain.types import (
    ChatHandoffTarget,
    ChatResponseType,
    ChatStage,
    ChatTicketStatus,
    ChatUrgency,
    RagConfidence,
)


class ChatRequest(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    message: str = Field(min_length=1, max_length=4000)
    session_id: str = Field(default="demo-session", min_length=1, max_length=100)
    user_id: str | None = Field(default=None, max_length=100)


class SourceOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    title: str
    excerpt: str
    page: int | None = None


class ChatTicketOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    ticket_id: str
    title: str
    description: str
    category: str
    authority: str
    location: dict[str, str] = Field(default_factory=dict)
    urgency: ChatUrgency = "medium"
    urgency_reason: str = ""
    incident_date: str | None = None
    attachments_mentioned: list[str] = Field(default_factory=list)
    contact_preference: str | None = None
    status: ChatTicketStatus = "Pending"
    created_at: str
    updated_at: str
    linked_to: str | None = None


class ChatResponse(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    type: ChatResponseType
    session_id: str
    reply_ar: str
    stage: ChatStage | None = None
    ticket: ChatTicketOut | None = None
    missing_fields: list[str] = Field(default_factory=list)
    requires_confirmation: bool = False
    handoff_to: ChatHandoffTarget | None = None
    sources: list[SourceOut] = Field(default_factory=list)
    confidence: RagConfidence | None = None
    found_in_kb: bool | None = None
    review_notes: list[str] = Field(default_factory=list)
    # True when the answer came from the offline fallback (all providers down/busy/over budget).
    degraded: bool = False
    request_id: str | None = None


class ReviewRequest(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    status: ChatTicketStatus
    reviewer_note: str | None = Field(default=None, max_length=500)


__all__ = [
    "ChatRequest",
    "ChatResponse",
    "ChatTicketOut",
    "ReviewRequest",
    "SourceOut",
]

