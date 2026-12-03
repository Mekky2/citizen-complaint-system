"""Explicit domain error catalog preserving Field -> Error -> Violation ownership."""

from __future__ import annotations

from typing import Any

from app.domain.types import ErrorCodeStr
from app.errors.base import CcsAppError


class AuthError(CcsAppError):
    """HTTP 401 missing, expired, or invalid staff Bearer JWT."""

    default_code = ErrorCodeStr("AUTH-001")
    default_field = "authorization"
    default_violation = "unauthorized"
    default_status_code = 401
    default_external_message = "Authentication credentials are missing or invalid."
    default_fix_message = "Sign in again and provide a valid Bearer token."
    default_retryable = False


class DepartmentScopeForbiddenError(CcsAppError):
    """HTTP 403 caller lacks department or team access for the requested resource."""

    default_code = ErrorCodeStr("AUTH-002")
    default_field = "department_id"
    default_violation = "department_scope_forbidden"
    default_status_code = 403
    default_external_message = "You do not have permission to access this department resource."
    default_fix_message = "Request access within your assigned department or team."
    default_retryable = False


class TicketNotFoundError(CcsAppError):
    """HTTP 404 ticket identifier was not found (or outside caller scope)."""

    default_code = ErrorCodeStr("TKT-001")
    default_field = "ticket_id"
    default_violation = "not_found"
    default_status_code = 404
    default_external_message = "The requested ticket was not found."
    default_fix_message = "Verify the ticket identifier and try again."
    default_retryable = False


class TicketTransitionError(CcsAppError):
    """HTTP 409 invalid ticket lifecycle transition."""

    default_code = ErrorCodeStr("TKT-002")
    default_field = "status"
    default_violation = "invalid_transition"
    default_status_code = 409
    default_external_message = "This ticket cannot transition to the requested status."
    default_fix_message = "Refresh the ticket status and choose a permitted workflow action."
    default_retryable = False


class ConsistencyDeclinedError(CcsAppError):
    """HTTP 409 synchronous authority consistency check declined the complaint."""

    default_code = ErrorCodeStr("AI-001")
    default_field = "authority"
    default_violation = "consistency_declined"
    default_status_code = 409
    default_external_message = "The complaint description does not match the selected authority."
    default_fix_message = "Choose the matching municipal authority or clarify the description."
    default_retryable = False


class ProviderUnavailableError(CcsAppError):
    """HTTP 503 upstream LLM provider unavailable (including 503 UNAVAILABLE high demand)."""

    default_code = ErrorCodeStr("LLM-503")
    default_field = "provider"
    default_violation = "unavailable"
    default_status_code = 503
    default_external_message = "The AI service is temporarily unavailable due to high demand."
    default_fix_message = "Wait a moment and retry your request."
    default_retryable = True


class ProviderRateLimitError(CcsAppError):
    """HTTP 429 upstream LLM provider quota or rate limit exceeded."""

    default_code = ErrorCodeStr("LLM-429")
    default_field = "provider"
    default_violation = "rate_limited"
    default_status_code = 429
    default_external_message = "The AI provider rate limit has been reached."
    default_fix_message = "Wait briefly before retrying or route to another key."
    default_retryable = True


class AllProviderKeysExhaustedError(CcsAppError):
    """HTTP 503 every configured key across every LLM provider is exhausted or cooling."""

    default_code = ErrorCodeStr("LLM-002")
    default_field = "llm_keys"
    default_violation = "all_keys_exhausted"
    default_status_code = 503
    default_external_message = "All configured AI provider keys are currently exhausted."
    default_fix_message = "Retry after key cooldowns expire or add healthy provider keys."
    default_retryable = True


class ValidationFieldError(CcsAppError):
    """HTTP 422 field-level validation error."""

    default_code = ErrorCodeStr("VAL-001")
    default_field = "payload"
    default_violation = "invalid_value"
    default_status_code = 422
    default_external_message = "One or more submitted fields are invalid."
    default_fix_message = "Correct the highlighted field and resubmit."
    default_retryable = False

    def __init__(
        self,
        external_message: str | None = None,
        *,
        field: str = "payload",
        violation: str = "invalid_value",
        code: ErrorCodeStr | str | None = None,
        status_code: int = 422,
        fix_message: str | None = None,
        internal_message: str | None = None,
        retryable: bool = False,
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(
            external_message,
            code=code,
            field=field,
            violation=violation,
            status_code=status_code,
            fix_message=fix_message,
            internal_message=internal_message,
            retryable=retryable,
            details=details,
        )


__all__ = [
    "AllProviderKeysExhaustedError",
    "AuthError",
    "ConsistencyDeclinedError",
    "DepartmentScopeForbiddenError",
    "ProviderRateLimitError",
    "ProviderUnavailableError",
    "TicketNotFoundError",
    "TicketTransitionError",
    "ValidationFieldError",
]
