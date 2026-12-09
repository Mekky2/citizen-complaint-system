"""Pydantic v2 contracts for portal endpoints matching @ccs/core/schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_serializer

from app.domain.types import (
    AttachmentMimeType,
    CategoryKey,
    DepartmentKey,
    TicketLifecycleStatus,
)
from app.domain.validation import strip_bidi_controls, validate_egyptian_national_id


class CategoryOptionOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str
    key: CategoryKey
    name_en: str
    name_ar: str
    label_en: str
    label_ar: str


class DepartmentOptionOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str
    key: DepartmentKey
    name_en: str
    name_ar: str
    label_en: str
    label_ar: str
    categories: list[CategoryOptionOut] = Field(default_factory=list)


class AttachmentInputIn(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    object_key: str = Field(min_length=1)
    mime_type: AttachmentMimeType
    bytes: int = Field(gt=0, le=5 * 1024 * 1024)

    @field_validator("object_key")
    @classmethod
    def _validate_object_key(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned or ".." in cleaned or cleaned.startswith("/"):
            raise ValueError("Invalid storage object key")
        return cleaned


class ComplaintLocationIn(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    lat: float = Field(ge=-90.0, le=90.0)
    lon: float = Field(ge=-180.0, le=180.0)
    address_text: str | None = None
    governorate: str | None = None

    @field_validator("address_text")
    @classmethod
    def _clean_address(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = strip_bidi_controls(value)
        if len(cleaned) > 500:
            raise ValueError("address_text must be at most 500 characters")
        return cleaned


class ComplaintCitizenIn(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    name: str
    national_id: str

    @field_validator("name")
    @classmethod
    def _clean_name(cls, value: str) -> str:
        cleaned = strip_bidi_controls(value)
        if not 2 <= len(cleaned) <= 120:
            raise ValueError("Citizen name must be between 2 and 120 characters")
        return cleaned

    @field_validator("national_id")
    @classmethod
    def _validate_nid(cls, value: str) -> str:
        return validate_egyptian_national_id(value)


class CreateComplaintIn(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    authority: DepartmentKey
    description: str
    location: ComplaintLocationIn
    citizen: ComplaintCitizenIn
    attachments: list[AttachmentInputIn] = Field(default_factory=list, max_length=5)

    @field_validator("description")
    @classmethod
    def _clean_description(cls, value: str) -> str:
        cleaned = strip_bidi_controls(value)
        if not 10 <= len(cleaned) <= 4000:
            raise ValueError("Description must be between 10 and 4000 characters")
        return cleaned


class CreateComplaintOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    ticket_id: str


class TrackingResponseOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    ticket_id: str
    status: TicketLifecycleStatus
    category: CategoryKey | None = None
    department: DepartmentKey | None = None
    created_at: datetime
    updated_at: datetime
    decline_reason: str | None = None

    @model_serializer(mode="wrap")
    def _serialize(self, handler):
        data = handler(self)
        if data.get("department") is None:
            data.pop("department", None)
        return data
