"""Pure identity validators: BIDI control stripping and Egyptian National ID validation.

Framework-agnostic (no SQLAlchemy/FastAPI imports) so Pydantic wire schemas can
depend on them without the schemas -> services inversion that `mvp_shared` caused.
"""

from __future__ import annotations

import re
from datetime import date
from typing import Final

_BIDI_CONTROLS_RE: Final[re.Pattern[str]] = re.compile(
    r"[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]"
)

EGYPTIAN_GOVERNORATE_CODES: Final[frozenset[str]] = frozenset(
    {
        "01",
        "02",
        "03",
        "04",
        "11",
        "12",
        "13",
        "14",
        "15",
        "16",
        "17",
        "18",
        "19",
        "21",
        "22",
        "23",
        "24",
        "25",
        "26",
        "27",
        "28",
        "29",
        "31",
        "32",
        "33",
        "34",
        "35",
        "88",
    }
)


def strip_bidi_controls(value: str) -> str:
    return _BIDI_CONTROLS_RE.sub("", value).strip()


def validate_egyptian_national_id(raw: str) -> str:
    normalized = re.sub(r"\s+", "", raw)
    if not re.fullmatch(r"\d{14}", normalized):
        raise ValueError("National ID must be a valid 14-digit Egyptian National ID")
    century = normalized[0]
    if century not in ("2", "3"):
        raise ValueError("Invalid National ID: must start with 2 or 3")
    year = (1900 if century == "2" else 2000) + int(normalized[1:3])
    month = int(normalized[3:5])
    day = int(normalized[5:7])
    try:
        birth = date(year, month, day)
    except ValueError as exc:
        raise ValueError("Invalid birth date encoded in National ID") from exc
    if birth > date.today():
        raise ValueError("Birth date in National ID cannot be in the future")
    if normalized[7:9] not in EGYPTIAN_GOVERNORATE_CODES:
        raise ValueError("Unknown governorate code in National ID")
    return normalized
