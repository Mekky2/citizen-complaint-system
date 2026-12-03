"""Error-as-Truth exception hierarchy, Pydantic v2 envelopes, and FastAPI handlers."""

from app.errors.base import CcsAppError
from app.errors.catalog import (
    AllProviderKeysExhaustedError,
    AuthError,
    ConsistencyDeclinedError,
    DepartmentScopeForbiddenError,
    ProviderRateLimitError,
    ProviderUnavailableError,
    TicketNotFoundError,
    TicketTransitionError,
    ValidationFieldError,
)
from app.errors.handlers import register_error_handlers
from app.errors.types import ErrorBody, ErrorEnvelope, FieldViolation

__all__ = [
    "AllProviderKeysExhaustedError",
    "AuthError",
    "CcsAppError",
    "ConsistencyDeclinedError",
    "DepartmentScopeForbiddenError",
    "ErrorBody",
    "ErrorEnvelope",
    "FieldViolation",
    "ProviderRateLimitError",
    "ProviderUnavailableError",
    "TicketNotFoundError",
    "TicketTransitionError",
    "ValidationFieldError",
    "register_error_handlers",
]
