"""Pydantic v2 contracts for /api/v1/staff/* endpoints matching @ccs/core/schemas."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_serializer,
    model_validator,
)

from app.domain.taxonomy import DEPARTMENT_METADATA
from app.domain.types import (
    AttachmentKind,
    AttachmentMimeType,
    CategoryKey,
    DepartmentKey,
    SeverityLevel,
    StaffRole,
    TicketLifecycleStatus,
)
from app.domain.validation import strip_bidi_controls
from app.schemas.portal import AttachmentInputIn


class StaffLocationOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    lat: float
    lon: float
    address_text: str | None = None

    @model_serializer(mode="wrap")
    def _serialize(self, handler):
        data = handler(self)
        if data.get("address_text") is None:
            data.pop("address_text", None)
        return data


class StaffUserProfileOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str
    email: str | None = None
    full_name: str | None = None
    role: StaffRole
    department_id: str
    department_key: DepartmentKey | None = None
    team_id: str | None = None
    is_active: bool

    @model_serializer(mode="wrap")
    def _serialize(self, handler):
        data = handler(self)
        for optional_only in ("email", "full_name", "department_key"):
            if not data.get(optional_only):
                data.pop(optional_only, None)
        if data.get("department_key") not in DEPARTMENT_METADATA:
            data.pop("department_key", None)
        return data


class AttachmentRecordOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str | None = None
    object_key: str
    mime_type: AttachmentMimeType
    bytes: int = Field(default=0, ge=0)
    kind: AttachmentKind
    uploaded_by: str | None = None
    created_at: datetime | None = None

    @model_serializer(mode="wrap")
    def _serialize(self, handler):
        data = handler(self)
        if data.get("id") is None:
            data.pop("id", None)
        if data.get("created_at") is None:
            data.pop("created_at", None)
        return data


class AuditLogEntryOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str | None = None
    actor_id: str
    ticket_id: str
    from_status: TicketLifecycleStatus | None
    to_status: TicketLifecycleStatus
    note: str | None = None
    created_at: datetime

    @model_serializer(mode="wrap")
    def _serialize(self, handler):
        data = handler(self)
        if data.get("id") is None:
            data.pop("id", None)
        return data


class TicketSummaryOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    ticket_id: str
    department: DepartmentKey | None
    category: CategoryKey | None
    severity: SeverityLevel
    status: TicketLifecycleStatus
    needs_manual_review: bool
    address_text: str | None = None
    created_at: datetime
    updated_at: datetime


class TicketDetailOut(TicketSummaryOut):
    description: str
    location: StaffLocationOut
    citizen_name: str
    citizen_national_id: str
    recommendations: list[str]
    rag_context: None = None
    assigned_team_id: str | None = None
    assigned_team_name: str | None = None
    completion_report: str | None = None
    rejection_note: str | None = None
    decline_reason: str | None = None
    attachments: list[AttachmentRecordOut]
    audit_log: list[AuditLogEntryOut]


class StaffMaintenanceTeamOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str
    name: str
    department_id: str


class StaffMaintenanceTaskOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    ticket_id: str
    status: TicketLifecycleStatus
    category: CategoryKey | None
    severity: SeverityLevel
    description: str
    location: StaffLocationOut
    team_id: str
    rejection_note: str | None = None
    completion_report: str | None = None
    attachments: list[AttachmentRecordOut]
    assigned_at: datetime | None = None
    updated_at: datetime

    @model_serializer(mode="wrap")
    def _serialize(self, handler):
        data = handler(self)
        if data.get("assigned_at") is None:
            data.pop("assigned_at", None)
        return data


class QueueStatsOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    total: int = Field(ge=0)
    pending: int = Field(ge=0)
    in_progress: int = Field(ge=0)
    verifying: int = Field(ge=0)
    critical: int = Field(ge=0)
    needs_manual_review: int = Field(ge=0)


class OverrideTriageIn(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    category: CategoryKey
    severity: SeverityLevel
    note: str | None = None

    @field_validator("note")
    @classmethod
    def _clean_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = strip_bidi_controls(value)
        if len(cleaned) > 500:
            raise ValueError("note must be at most 500 characters")
        return cleaned


class AssignTeamIn(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    team_id: UUID


class RejectProofIn(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    note: str

    @field_validator("note")
    @classmethod
    def _clean_note(cls, value: str) -> str:
        cleaned = strip_bidi_controls(value)
        if not 3 <= len(cleaned) <= 500:
            raise ValueError("Rejection note must be between 3 and 500 characters")
        return cleaned


class CompleteTaskIn(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    completion_report: str | None = None
    attachments: list[AttachmentInputIn] = Field(default_factory=list, max_length=5)

    @field_validator("completion_report")
    @classmethod
    def _clean_report(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = strip_bidi_controls(value)
        if len(cleaned) > 2000:
            raise ValueError("completion_report must be at most 2000 characters")
        return cleaned

    @model_validator(mode="after")
    def _require_proof(self) -> CompleteTaskIn:
        has_report = bool(self.completion_report and len(self.completion_report.strip()) > 0)
        if not has_report and len(self.attachments) == 0:
            raise ValueError("At least one proof item (photo or completion report) is required")
        return self
