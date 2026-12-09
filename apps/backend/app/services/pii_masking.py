"""PII masking for outbound LLM requests (Golden Rule 1 boundary helper)."""

from __future__ import annotations

import re
from typing import Final

_NATIONAL_ID_ANY_RE: Final[re.Pattern[str]] = re.compile(r"\b\d{14}\b")
_PHONE_ANY_RE: Final[re.Pattern[str]] = re.compile(r"(?:\+?20|0)?1[0125]\d{8}\b")
_EMAIL_ANY_RE: Final[re.Pattern[str]] = re.compile(
    r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"
)


def mask_pii(
    text: str,
    *,
    citizen_name: str | None = None,
    national_id: str | None = None,
) -> str:
    """Redact personal identifiers before any outbound LLM request."""
    masked = text
    if national_id:
        masked = masked.replace(national_id, "[NATIONAL_ID]")
    masked = _NATIONAL_ID_ANY_RE.sub("[NATIONAL_ID]", masked)
    masked = _PHONE_ANY_RE.sub("[PHONE]", masked)
    masked = _EMAIL_ANY_RE.sub("[EMAIL]", masked)
    if citizen_name and len(citizen_name.strip()) >= 2:
        pattern = re.compile(re.escape(citizen_name.strip()), re.IGNORECASE)
        masked = pattern.sub("[CITIZEN]", masked)
    return masked
