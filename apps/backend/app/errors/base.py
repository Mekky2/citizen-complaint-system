"""Base domain exception carrying segregated internal, external, and fix messages."""

from __future__ import annotations

from typing import Any

from app.domain.types import ErrorCodeStr, coerce_error_code
from app.errors.types import ErrorBody, ErrorEnvelope


class CcsAppError(Exception):
    """Base application exception mapped deterministically to HTTP ErrorEnvelope responses."""

    default_code: ErrorCodeStr = ErrorCodeStr("SYS-001")
    default_field: str | None = None
    default_violation: str = "internal_error"
    default_status_code: int = 500
    default_external_message: str = "An unexpected error occurred."
    default_fix_message: str | None = "Please try again later."
    default_retryable: bool = False

    def __init__(
        self,
        external_message: str | None = None,
        *,
        code: ErrorCodeStr | str | None = None,
        field: str | None = None,
        violation: str | None = None,
        status_code: int | None = None,
        fix_message: str | None = None,
        internal_message: str | None = None,
        retryable: bool | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:
        resolved_code = (
            code
            if isinstance(code, str) and code == str(self.default_code)
            else coerce_error_code(str(code))
            if code is not None
            else self.default_code
        )
        resolved_external = external_message or self.default_external_message
        resolved_internal = internal_message or resolved_external
        super().__init__(resolved_internal)

        self.code: ErrorCodeStr = resolved_code
        self.field: str | None = field if field is not None else self.default_field
        self.violation: str = violation or self.default_violation
        self.status_code: int = status_code if status_code is not None else self.default_status_code
        self.external_message: str = resolved_external
        self.fix_message: str | None = (
            fix_message if fix_message is not None else self.default_fix_message
        )
        self.internal_message: str = resolved_internal
        self.retryable: bool = self.default_retryable if retryable is None else retryable
        self.details: dict[str, Any] = dict(details) if details is not None else {}

    def to_envelope(self, *, debug_traceback: str | None = None) -> ErrorEnvelope:
        """Project this exception into a safe external ErrorEnvelope."""
        return ErrorEnvelope(
            error=ErrorBody(
                code=self.code,
                field=self.field,
                violation=self.violation,
                message=self.external_message,
                fix=self.fix_message,
                retryable=self.retryable,
                details=self.details,
                debug_traceback=debug_traceback,
            )
        )


__all__ = ["CcsAppError"]
