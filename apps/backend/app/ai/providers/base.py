"""Provider protocol, frozen key configuration, response model, and failure classifier."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import Any, Literal, Protocol, runtime_checkable

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.domain.types import CostTier, PositiveTimeoutSeconds, ProviderIdStr

ProviderErrorCategory = Literal[
    "unavailable_503",
    "rate_limit_429",
    "auth_error",
    "timeout",
    "server_5xx",
    "bad_request_4xx",
    "unknown",
]


def mask_api_key(api_key: str) -> str:
    """Return a safe masked fingerprint showing at most the last 4 characters."""
    stripped = api_key.strip()
    if len(stripped) <= 4:
        return "****"
    return f"***{stripped[-4:]}"


def extract_retry_after(headers: Mapping[str, Any] | None) -> float | None:
    """Parse Retry-After header seconds within [0, 3600], returning None if invalid."""
    if not headers:
        return None
    raw = None
    for key, val in headers.items():
        if str(key).lower() == "retry-after":
            raw = val
            break
    if raw is None:
        return None
    try:
        seconds = float(raw)
    except (TypeError, ValueError):
        return None
    return seconds if 0.0 <= seconds <= 3600.0 else None


class ProviderKeyConfig(BaseModel):
    """Immutable configuration for a single provider API key + model target."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    provider: ProviderIdStr
    model: str = Field(min_length=1)
    api_key: str = Field(min_length=1, repr=False)
    base_url: str | None = None
    system_prompt: str | None = None
    temperature: float = Field(default=0.0, ge=0.0, le=2.0)
    timeout_seconds: PositiveTimeoutSeconds = 30.0
    max_tokens: int = Field(default=1024, ge=1, le=65536)
    cost_tier: CostTier = "free"
    label: str = ""

    @field_validator("provider", mode="before")
    @classmethod
    def _normalize_provider(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("provider must be a string")
        cleaned = value.strip().lower()
        if not cleaned:
            raise ValueError("provider must be non-empty")
        return cleaned

    @property
    def key_fingerprint(self) -> str:
        """Masked key identifier safe for logs, snapshots, and usage matrices."""
        return mask_api_key(self.api_key)


class ProviderResponse(BaseModel):
    """Normalized response returned by any LLMProvider implementation."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    text: str = ""
    provider: str = Field(min_length=1)
    model: str = Field(min_length=1)
    tokens_in: int = Field(default=0, ge=0)
    tokens_out: int = Field(default=0, ge=0)
    tool_calls: tuple[dict[str, Any], ...] = ()
    raw_finish_reason: str | None = None


class ProviderCallError(Exception):
    """Normalized provider failure with classification for key rotation and circuit state."""

    def __init__(
        self,
        safe_message: str,
        *,
        provider: str,
        category: ProviderErrorCategory,
        transient: bool,
        status_code: int | None = None,
        retry_after_seconds: float | None = None,
        error_status: str | None = None,
    ) -> None:
        super().__init__(safe_message)
        self.safe_message = safe_message
        self.provider = provider
        self.category: ProviderErrorCategory = category
        self.transient = transient
        self.status_code = status_code
        self.retry_after_seconds = retry_after_seconds
        self.error_status = error_status


def _extract_error_envelope_fields(payload: Any) -> tuple[int | None, str | None, str]:
    """Extract (code, status, message) from Google/Groq/OpenAI JSON error payloads."""
    if not isinstance(payload, Mapping):
        return None, None, ""
    inner = payload.get("error")
    source = inner if isinstance(inner, Mapping) else payload
    raw_code = source.get("code")
    parsed_code = raw_code if isinstance(raw_code, int) else None
    raw_status = source.get("status")
    parsed_status = str(raw_status).strip().upper() if raw_status else None
    raw_msg = source.get("message")
    parsed_msg = str(raw_msg) if raw_msg else ""
    return parsed_code, parsed_status, parsed_msg


def classify_http_failure(
    provider: str,
    *,
    status_code: int | None = None,
    error_status: str | None = None,
    response_json: Any = None,
    retry_after_seconds: float | None = None,
    is_timeout: bool = False,
    is_connection_error: bool = False,
    exc_type_name: str = "ProviderError",
) -> ProviderCallError:
    """Classify HTTP/SDK errors including 503 UNAVAILABLE high-demand JSON payloads."""
    json_code, json_status, json_msg = _extract_error_envelope_fields(response_json)
    resolved_status_code = status_code if status_code is not None else json_code
    resolved_error_status = (error_status or json_status or "").strip().upper() or None
    lowered_msg = json_msg.lower()

    if is_timeout:
        return ProviderCallError(
            f"{provider} request timed out ({exc_type_name})",
            provider=provider,
            category="timeout",
            transient=True,
            status_code=resolved_status_code or 504,
            retry_after_seconds=retry_after_seconds,
            error_status=resolved_error_status,
        )

    if (
        resolved_status_code == 503
        or resolved_error_status == "UNAVAILABLE"
        or ("high demand" in lowered_msg and resolved_status_code in (None, 503))
    ):
        return ProviderCallError(
            f"{provider} service unavailable (503 UNAVAILABLE)",
            provider=provider,
            category="unavailable_503",
            transient=True,
            status_code=503,
            retry_after_seconds=retry_after_seconds,
            error_status=resolved_error_status or "UNAVAILABLE",
        )

    if resolved_status_code == 429 or resolved_error_status == "RESOURCE_EXHAUSTED":
        return ProviderCallError(
            f"{provider} rate limit exceeded (429)",
            provider=provider,
            category="rate_limit_429",
            transient=True,
            status_code=429,
            retry_after_seconds=retry_after_seconds,
            error_status=resolved_error_status or "RESOURCE_EXHAUSTED",
        )

    if resolved_status_code in (401, 403):
        return ProviderCallError(
            f"{provider} authentication/authorization failed ({resolved_status_code})",
            provider=provider,
            category="auth_error",
            transient=False,
            status_code=resolved_status_code,
            retry_after_seconds=retry_after_seconds,
            error_status=resolved_error_status,
        )

    if is_connection_error or (resolved_status_code is not None and resolved_status_code >= 500):
        return ProviderCallError(
            f"{provider} server/connection error ({exc_type_name})",
            provider=provider,
            category="server_5xx",
            transient=True,
            status_code=resolved_status_code,
            retry_after_seconds=retry_after_seconds,
            error_status=resolved_error_status,
        )

    if resolved_status_code is not None and 400 <= resolved_status_code < 500:
        return ProviderCallError(
            f"{provider} client request error ({resolved_status_code})",
            provider=provider,
            category="bad_request_4xx",
            transient=False,
            status_code=resolved_status_code,
            retry_after_seconds=retry_after_seconds,
            error_status=resolved_error_status,
        )

    return ProviderCallError(
        f"{provider} call failed ({exc_type_name})",
        provider=provider,
        category="unknown",
        transient=False,
        status_code=resolved_status_code,
        retry_after_seconds=retry_after_seconds,
        error_status=resolved_error_status,
    )


@runtime_checkable
class LLMProvider(Protocol):
    """Unified provider seam implemented by Gemini, Groq, and OpenAI-compatible adapters."""

    def complete(self, system: str, user: str) -> str: ...

    def generate(
        self,
        *,
        messages: Sequence[Mapping[str, Any]],
        system_prompt: str | None = None,
        tools: Sequence[Mapping[str, Any]] | None = None,
        tool_choice: str | Mapping[str, Any] | None = None,
        response_schema: Mapping[str, Any] | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
    ) -> ProviderResponse: ...


__all__ = [
    "LLMProvider",
    "ProviderCallError",
    "ProviderErrorCategory",
    "ProviderKeyConfig",
    "ProviderResponse",
    "classify_http_failure",
    "extract_retry_after",
    "mask_api_key",
]
