"""Shared hardened domain types, closed literals, and TypedDict contracts for the backend."""

from __future__ import annotations

import re
import secrets
from typing import Annotated, Any, Final, Literal, NewType, NoReturn, TypedDict
from typing import assert_never as _assert_never

from pydantic import Field

CcsEnvMode = Literal["dev", "test", "staging", "production"]
ProviderName = Literal["gemini", "groq", "openai_compat"]
BUILTIN_PROVIDERS: Final[tuple[ProviderName, ...]] = ("gemini", "groq", "openai_compat")

DepartmentKey = Literal["water", "electricity", "roads", "garbage"]
CategoryKey = Literal[
    "pipe_leak",
    "sewage_overflow",
    "water_outage",
    "water_contamination",
    "dead_streetlight",
    "exposed_wiring",
    "power_outage",
    "damaged_pole",
    "pothole",
    "road_subsidence",
    "blocked_drain",
    "damaged_sidewalk",
    "uncollected_trash",
    "overflowing_bin",
    "construction_debris",
    "illegal_dumping",
]
TicketLifecycleStatus = Literal[
    "Received",
    "Declined",
    "Pending",
    "Approved",
    "Dismissed",
    "In Progress",
    "Verifying",
    "Done",
]
ChatTicketStatus = Literal[
    "Declined",
    "Pending",
    "Approved",
    "Dismissed",
    "In Progress",
    "Verifying",
    "Done",
]
SeverityLevel = Literal["Critical", "High", "Medium", "Low", "Unclassified"]
AttachmentMimeType = Literal["image/jpeg", "image/png"]
AttachmentKind = Literal["citizen", "proof"]

CircuitState = Literal["closed", "open", "half_open"]
HealthStatus = Literal["ok", "degraded", "unhealthy"]
DatabaseStatus = Literal["connected", "unreachable"]
ReadinessStatus = Literal["ready", "degraded"]
EmbeddingProviderName = Literal["hashing", "openai_compatible"]
SeedMode = Literal["fresh", "minimal", "demo"]
StaffRole = Literal["reviewer", "maintenance", "super_admin", "admin"]
OperationalPhase = Literal["intake", "triage", "execution", "verification", "closed"]
CostTier = Literal["free", "low", "standard", "premium"]

ChatResponseType = Literal["complaint", "rag"]
ChatUrgency = Literal["critical", "high", "medium", "low"]
RagConfidence = Literal["high", "medium", "low"]
ChatHandoffTarget = Literal["complaint", "rag"]
ChatStage = Literal[
    "collecting",
    "awaiting_confirmation",
    "submitted",
    "linked",
    "handoff",
    "cancelled",
]

TICKET_CODE_ALPHABET: Final[str] = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
TICKET_CODE_REGEX: Final[re.Pattern[str]] = re.compile(r"^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$")

COST_TIER_RANK: Final[dict[CostTier, int]] = {
    "free": 0,
    "low": 1,
    "standard": 2,
    "premium": 3,
}

TicketCode = NewType("TicketCode", str)
ErrorCodeStr = NewType("ErrorCodeStr", str)

NonEmptyStr = Annotated[str, Field(min_length=1)]
ProviderIdStr = Annotated[str, Field(min_length=1, max_length=64)]
PositiveTimeoutSeconds = Annotated[float, Field(gt=0.0, le=300.0)]


class IngestStatsDict(TypedDict):
    inserted: int
    updated: int
    skipped: int
    documents: int


class KeyPoolSnapshotDict(TypedDict):
    keys_total: int
    keys_available: int
    keys_open: int
    keys_half_open: int
    failures: int
    successes: int


class ProviderSnapshotDict(KeyPoolSnapshotDict):
    name: str
    model: str


class BudgetSnapshotDict(TypedDict):
    day: str
    global_requests: int
    global_tokens: int
    tracked_users: int


class SessionStoreSnapshotDict(TypedDict):
    sessions: int
    evictions: int


class AnswerCacheSnapshotDict(TypedDict):
    entries: int
    hits: int
    misses: int
    max_entries: int


class RateLimiterSnapshotDict(TypedDict):
    tracked_clients: int
    rejected: int


class ConcurrencyGateSnapshotDict(TypedDict):
    max_concurrent: int
    rejected: int


class KnowledgeCountsDict(TypedDict):
    documents: int
    chunks: int


class KnowledgeSummaryDict(KnowledgeCountsDict):
    version: int


class KeyUsageEntryDict(TypedDict):
    provider: str
    key_fingerprint: str
    model: str
    cost_tier: CostTier
    label: str
    requests_total: int
    requests_succeeded: int
    tool_calls_total: int
    tokens_in: int
    tokens_out: int
    rate_limit_hits: int
    unavailable_503_hits: int
    auth_errors: int
    circuit_state: CircuitState
    cooldown_remaining_seconds: float


class KeyUsageMatrixDict(TypedDict):
    keys: list[KeyUsageEntryDict]
    total_keys: int
    available_keys: int
    total_requests: int
    total_succeeded: int
    total_tokens_in: int
    total_tokens_out: int
    all_exhausted: bool


class LlmGatewaySnapshotDict(TypedDict):
    calls: int
    failures: int
    offline_calls: int
    providers: list[ProviderSnapshotDict]
    usage_matrix: KeyUsageMatrixDict
    budget: BudgetSnapshotDict | None
    offline_available: bool


class ReadinessLlmDict(TypedDict):
    providers: list[ProviderSnapshotDict]
    paid_provider_available: bool
    offline_fallback: bool


class ReadinessReportDict(TypedDict):
    status: ReadinessStatus
    knowledge: KnowledgeCountsDict
    llm: ReadinessLlmDict
    sessions: SessionStoreSnapshotDict
    cache: AnswerCacheSnapshotDict


class AdminStatusReportDict(TypedDict):
    env: str
    degraded: bool
    llm: LlmGatewaySnapshotDict
    sessions: SessionStoreSnapshotDict
    cache: AnswerCacheSnapshotDict
    rate_limit: RateLimiterSnapshotDict
    request_gate: ConcurrencyGateSnapshotDict
    tickets: int
    knowledge: KnowledgeSummaryDict


class SourceDict(TypedDict):
    title: str
    excerpt: str
    page: int | None


class ChatTicketDict(TypedDict):
    ticket_id: str
    title: str
    description: str
    category: str
    authority: str
    location: dict[str, str]
    urgency: str
    urgency_reason: str
    incident_date: str | None
    attachments_mentioned: list[str]
    contact_preference: str | None
    status: str
    created_at: str
    updated_at: str
    linked_to: str | None


class ChatTurnPayloadDict(TypedDict):
    type: ChatResponseType
    session_id: str
    reply_ar: str
    stage: str | None
    ticket: ChatTicketDict | None
    missing_fields: list[str]
    requires_confirmation: bool
    handoff_to: str | None
    sources: list[SourceDict]
    confidence: str | None
    found_in_kb: bool | None
    review_notes: list[str]
    degraded: bool
    request_id: str | None


def assert_never(value: NoReturn, message: str | None = None) -> NoReturn:
    """Exhaustiveness guard for closed unions and literal branches."""
    if message is not None:
        raise AssertionError(message)
    return _assert_never(value)


def cost_tier_rank(tier: CostTier) -> int:
    """Return numeric sort rank for a configured cost tier (lower = cheaper)."""
    return COST_TIER_RANK[tier]


def coerce_error_code(raw: str) -> ErrorCodeStr:
    """Validate and wrap a machine-readable error code string."""
    cleaned = raw.strip().upper()
    if not cleaned:
        raise ValueError("Error code must be non-empty")
    return ErrorCodeStr(cleaned)


def generate_ticket_code() -> str:
    """Generate a collision-resistant 8-character TicketCode (no 0/O or 1/I/L)."""
    return "".join(secrets.choice(TICKET_CODE_ALPHABET) for _ in range(8))


def coerce_ticket_code(raw: str) -> TicketCode:
    """Wrap a non-empty ticket identifier into a nominal TicketCode."""
    cleaned = raw.strip().upper()
    if not cleaned:
        raise ValueError("Ticket code must be non-empty")
    return TicketCode(cleaned)


__all__ = [
    "BUILTIN_PROVIDERS",
    "COST_TIER_RANK",
    "AdminStatusReportDict",
    "AnswerCacheSnapshotDict",
    "Any",
    "AttachmentKind",
    "AttachmentMimeType",
    "BudgetSnapshotDict",
    "CategoryKey",
    "CcsEnvMode",
    "ChatHandoffTarget",
    "ChatResponseType",
    "ChatStage",
    "ChatTicketDict",
    "ChatTicketStatus",
    "ChatTurnPayloadDict",
    "ChatUrgency",
    "CircuitState",
    "ConcurrencyGateSnapshotDict",
    "CostTier",
    "DatabaseStatus",
    "DepartmentKey",
    "EmbeddingProviderName",
    "ErrorCodeStr",
    "HealthStatus",
    "IngestStatsDict",
    "KeyPoolSnapshotDict",
    "KeyUsageEntryDict",
    "KeyUsageMatrixDict",
    "KnowledgeCountsDict",
    "KnowledgeSummaryDict",
    "LlmGatewaySnapshotDict",
    "NonEmptyStr",
    "OperationalPhase",
    "PositiveTimeoutSeconds",
    "ProviderIdStr",
    "ProviderName",
    "ProviderSnapshotDict",
    "RagConfidence",
    "RateLimiterSnapshotDict",
    "ReadinessLlmDict",
    "ReadinessReportDict",
    "ReadinessStatus",
    "SeedMode",
    "SessionStoreSnapshotDict",
    "SeverityLevel",
    "SourceDict",
    "StaffRole",
    "TICKET_CODE_ALPHABET",
    "TICKET_CODE_REGEX",
    "TicketCode",
    "TicketLifecycleStatus",
    "assert_never",
    "coerce_error_code",
    "coerce_ticket_code",
    "cost_tier_rank",
    "generate_ticket_code",
]
