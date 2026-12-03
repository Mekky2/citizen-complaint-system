"""FastAPI exception handlers enforcing the ErrorEnvelope contract and dev-only tracebacks."""

from __future__ import annotations

import logging
import traceback
from collections.abc import Callable

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.domain.types import ErrorCodeStr
from app.errors.base import CcsAppError
from app.errors.types import ErrorBody, ErrorEnvelope, FieldViolation

logger = logging.getLogger(__name__)


def _extract_field_violations(exc: RequestValidationError) -> list[FieldViolation]:
    """Build sanitized FieldViolation objects without echoing raw PII inputs."""
    violations: list[FieldViolation] = []
    for raw in exc.errors():
        loc = raw.get("loc", ())
        parts = [str(part) for part in loc if part not in {"body", "query", "path"}]
        field_name = ".".join(parts) if parts else "body"
        violation_type = str(raw.get("type") or "invalid_value")
        msg = str(raw.get("msg") or "Invalid field value.")
        violations.append(
            FieldViolation(
                field=field_name,
                violation=violation_type,
                message=msg,
            )
        )
    return violations


def register_error_handlers(app: FastAPI, *, is_dev_fn: Callable[[], bool]) -> None:
    """Attach canonical ErrorEnvelope exception handlers to a FastAPI application."""

    @app.exception_handler(CcsAppError)
    async def handle_ccs_app_error(request: Request, exc: CcsAppError) -> JSONResponse:
        tb = traceback.format_exc() if (is_dev_fn() and exc.status_code >= 500) else None
        logger.warning(
            "ccs_app_error path=%s code=%s status=%s field=%s",
            request.url.path,
            exc.code,
            exc.status_code,
            exc.field,
        )
        envelope = exc.to_envelope(debug_traceback=tb)
        return JSONResponse(status_code=exc.status_code, content=envelope.model_dump(mode="json"))

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        violations = _extract_field_violations(exc)
        primary = violations[0] if violations else None
        envelope = ErrorEnvelope(
            error=ErrorBody(
                code=ErrorCodeStr("VAL-422"),
                field=primary.field if primary else "body",
                violation=primary.violation if primary else "validation_error",
                message="One or more request fields failed validation.",
                fix="Correct the invalid fields in details.violations and retry.",
                retryable=False,
                details={"violations": [v.model_dump(mode="json") for v in violations]},
                debug_traceback=None,
            )
        )
        logger.warning(
            "validation_error path=%s count=%s",
            request.url.path,
            len(violations),
        )
        return JSONResponse(status_code=422, content=envelope.model_dump(mode="json"))

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        tb = traceback.format_exc() if is_dev_fn() else None
        logger.error("unexpected_error path=%s type=%s", request.url.path, type(exc).__name__)
        envelope = ErrorEnvelope(
            error=ErrorBody(
                code=ErrorCodeStr("SYS-500"),
                field=None,
                violation="unexpected_error",
                message="An unexpected internal error occurred.",
                fix="Please retry shortly.",
                retryable=True,
                details={},
                debug_traceback=tb,
            )
        )
        return JSONResponse(status_code=500, content=envelope.model_dump(mode="json"))


__all__ = ["register_error_handlers"]
