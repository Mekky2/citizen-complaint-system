"""Pydantic v2 error envelope contracts (Error-as-Truth boundary models)."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.domain.types import ErrorCodeStr


class FieldViolation(BaseModel):
    """Single offending input field with a machine-readable violation token."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    field: str = Field(min_length=1)
    violation: str = Field(min_length=1)
    message: str = Field(min_length=1)


class ErrorBody(BaseModel):
    """Segregated external error payload returned inside every ErrorEnvelope."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    code: ErrorCodeStr
    field: str | None = None
    violation: str = Field(min_length=1)
    message: str = Field(min_length=1)
    fix: str | None = None
    retryable: bool = False
    details: dict[str, Any] = Field(default_factory=dict)
    debug_traceback: str | None = None


class ErrorEnvelope(BaseModel):
    """Canonical top-level JSON envelope: ``{ "error": { ... } }``."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    error: ErrorBody


__all__ = ["ErrorBody", "ErrorEnvelope", "FieldViolation"]
