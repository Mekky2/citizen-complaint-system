"""Shared taxonomy, status/severity mapping, National ID, PII masking, and lookup helpers."""

from __future__ import annotations

import re
import secrets
import uuid
from datetime import date
from typing import Final

from sqlalchemy.orm import Session, selectinload

from app.models.enums import Severity, TicketStatus
from app.models.ticket import Ticket

TICKET_CODE_ALPHABET: Final[str] = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
TICKET_CODE_RE: Final[re.Pattern[str]] = re.compile(r"^[2-9A-HJ-KM-NP-Z]{8}$")
_BIDI_CONTROLS_RE: Final[re.Pattern[str]] = re.compile(
    r"[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]"
)
_NATIONAL_ID_ANY_RE: Final[re.Pattern[str]] = re.compile(r"\b\d{14}\b")
_PHONE_ANY_RE: Final[re.Pattern[str]] = re.compile(r"(?:\+?20|0)?1[0125]\d{8}\b")
_EMAIL_ANY_RE: Final[re.Pattern[str]] = re.compile(
    r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"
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

DEPARTMENT_METADATA: Final[dict[str, dict[str, object]]] = {
    "water": {
        "en": "Water & Sanitation",
        "ar": "مياه الشرب والصرف الصحي",
        "categories": {
            "pipe_leak": ("Pipe Leak / Burst Main", "كسر أو تسرب ماسورة مياه"),
            "sewage_overflow": ("Sewage Overflow", "طفح صرف صحي"),
            "water_outage": ("Water Outage / Low Pressure", "انقطاع أو ضعف المياه"),
            "water_contamination": ("Water Contamination", "تلوث مياه الشرب"),
        },
    },
    "electricity": {
        "en": "Electricity & Street Lighting",
        "ar": "الكهرباء والإنارة العامة",
        "categories": {
            "dead_streetlight": ("Broken / Dead Streetlight", "عطل عمود إنارة"),
            "exposed_wiring": (
                "Exposed Cable / Open Junction Box",
                "أسلاك مكشوفة أو صندوق كهرباء مفتوح",
            ),
            "power_outage": ("Area Power Outage", "انقطاع التيار الكهربائي"),
            "damaged_pole": ("Leaning / Damaged Light Pole", "عمود إنارة مائل أو تالف"),
        },
    },
    "roads": {
        "en": "Roads & Sidewalks",
        "ar": "الطرق والأرصفة",
        "categories": {
            "pothole": ("Pothole / Road Damage", "حفرة أو تآكل بالأسفلت"),
            "road_subsidence": ("Road Subsidence / Collapse", "هبوط أرضي بالطريق"),
            "blocked_drain": ("Blocked Stormwater Drain", "انسداد بالوعة أمطار"),
            "damaged_sidewalk": ("Broken Sidewalk / Curb", "تلف رصيف أو إعاقة مشاة"),
        },
    },
    "garbage": {
        "en": "Garbage & Cleanliness",
        "ar": "النظافة والمخلفات",
        "categories": {
            "uncollected_trash": ("Uncollected Garbage Pile", "تراكم قمامة غير مرفوعة"),
            "overflowing_bin": ("Overflowing Street Bin", "امتلاء صندوق قمامة"),
            "construction_debris": (
                "Construction / Demolition Debris",
                "مخلفات هدم وبناء",
            ),
            "illegal_dumping": ("Illegal Dumping / Burning", "إلقاء أو حرق مخلفات عشوائي"),
        },
    },
}

CATEGORY_TO_DEPARTMENT: Final[dict[str, str]] = {
    cat_key: dept_key
    for dept_key, meta in DEPARTMENT_METADATA.items()
    for cat_key in meta["categories"]  # type: ignore[union-attr]
}

SEVERITY_SORT_RANK: Final[dict[str, int]] = {
    "Critical": 0,
    "High": 1,
    "Medium": 2,
    "Low": 3,
    "Unclassified": 4,
}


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


def generate_ticket_code() -> str:
    return "".join(secrets.choice(TICKET_CODE_ALPHABET) for _ in range(8))


def db_status_to_lifecycle(
    db_status: TicketStatus, *, decline_reason: str | None = None
) -> str:
    mapping = {
        TicketStatus.submitted: "Received",
        TicketStatus.under_ai_review: "Received",
        TicketStatus.awaiting_approval: "Pending",
        TicketStatus.assigned: "Approved",
        TicketStatus.in_progress: "In Progress",
        TicketStatus.pending_verification: "Verifying",
        TicketStatus.completed: "Done",
        TicketStatus.cancelled: "Dismissed",
    }
    if db_status == TicketStatus.rejected:
        return "Declined" if decline_reason else "Dismissed"
    return mapping[db_status]


def db_severity_to_lifecycle(severity: Severity | None) -> str:
    if severity is None:
        return "Unclassified"
    return {
        Severity.critical: "Critical",
        Severity.high: "High",
        Severity.medium: "Medium",
        Severity.low: "Low",
    }[severity]


def lifecycle_severity_to_db(severity: str) -> Severity | None:
    return {
        "Critical": Severity.critical,
        "High": Severity.high,
        "Medium": Severity.medium,
        "Low": Severity.low,
        "Unclassified": None,
    }[severity]


def resolve_ticket_by_identifier(
    db: Session,
    identifier: str,
    *,
    with_details: bool = False,
) -> Ticket | None:
    cleaned = identifier.strip()
    if not cleaned:
        return None
    query = db.query(Ticket)
    if with_details:
        query = query.options(
            selectinload(Ticket.media),
            selectinload(Ticket.status_history),
        )
    try:
        parsed_uuid = uuid.UUID(cleaned)
    except ValueError:
        return query.filter(Ticket.ticket_code == cleaned.upper()).first()
    return query.filter(Ticket.id == parsed_uuid).first()


def resolve_ticket_code(ticket: Ticket) -> str:
    """Return a valid 8-char TicketId string even for legacy rows lacking ticket_code."""
    if ticket.ticket_code and TICKET_CODE_RE.match(ticket.ticket_code):
        return ticket.ticket_code
    if ticket.title and TICKET_CODE_RE.match(ticket.title):
        return ticket.title
    raw = str(ticket.id).replace("-", "").upper()
    chars: list[str] = []
    for ch in raw:
        idx = int(ch, 16) % len(TICKET_CODE_ALPHABET)
        chars.append(TICKET_CODE_ALPHABET[idx])
        if len(chars) == 8:
            break
    return "".join(chars)
