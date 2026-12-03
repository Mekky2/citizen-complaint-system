"""Pydantic v2 response schemas for system info, health, readiness, knowledge, and status routes."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from app.ai.router import KeyUsageMatrix
from app.domain.types import (
    CcsEnvMode,
    DatabaseStatus,
    EmbeddingProviderName,
    HealthStatus,
    ReadinessStatus,
)


class ProviderSnapshotOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    name: str
    model: str
    keys_total: int = Field(ge=0)
    keys_available: int = Field(ge=0)
    keys_open: int = Field(ge=0)
    keys_half_open: int = Field(ge=0)
    failures: int = Field(ge=0)
    successes: int = Field(ge=0)


class BudgetSnapshotOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    day: str
    global_requests: int = Field(ge=0)
    global_tokens: int = Field(ge=0)
    tracked_users: int = Field(ge=0)


class LlmGatewaySnapshotOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    calls: int = Field(ge=0)
    failures: int = Field(ge=0)
    offline_calls: int = Field(ge=0)
    providers: list[ProviderSnapshotOut] = Field(default_factory=list)
    usage_matrix: KeyUsageMatrix
    budget: BudgetSnapshotOut | None = None
    offline_available: bool


class SessionStoreSnapshotOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    sessions: int = Field(ge=0)
    evictions: int = Field(ge=0)


class AnswerCacheSnapshotOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    entries: int = Field(ge=0)
    hits: int = Field(ge=0)
    misses: int = Field(ge=0)
    max_entries: int = Field(ge=1)


class RateLimiterSnapshotOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    tracked_clients: int = Field(ge=0)
    rejected: int = Field(ge=0)


class ConcurrencyGateSnapshotOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    max_concurrent: int = Field(ge=1)
    rejected: int = Field(ge=0)


class IngestStatsOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    inserted: int = Field(ge=0)
    updated: int = Field(ge=0)
    skipped: int = Field(ge=0)
    documents: int = Field(ge=0)


class KnowledgeCountsOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    documents: int = Field(ge=0)
    chunks: int = Field(ge=0)


class KnowledgeSummaryOut(KnowledgeCountsOut):
    version: int = Field(ge=0)


class KnowledgeStatusOut(KnowledgeCountsOut):
    embedding_provider: EmbeddingProviderName
    embedding_dimension: int = Field(ge=1)
    version: int = Field(ge=0)
    ingest: IngestStatsOut


class ReadinessLlmOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    providers: list[ProviderSnapshotOut] = Field(default_factory=list)
    paid_provider_available: bool
    offline_fallback: bool


class ReadinessOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    status: ReadinessStatus
    knowledge: KnowledgeCountsOut
    llm: ReadinessLlmOut
    sessions: SessionStoreSnapshotOut
    cache: AnswerCacheSnapshotOut


class AdminStatusOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    env: str
    degraded: bool
    llm: LlmGatewaySnapshotOut
    sessions: SessionStoreSnapshotOut
    cache: AnswerCacheSnapshotOut
    rate_limit: RateLimiterSnapshotOut
    request_gate: ConcurrencyGateSnapshotOut
    tickets: int = Field(ge=0)
    knowledge: KnowledgeSummaryOut


class SystemInfoOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    app_name: str
    org_name: str
    version: str
    environment: CcsEnvMode
    status: HealthStatus
    database: DatabaseStatus
    support_email: str


class HealthOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    status: HealthStatus
    database: DatabaseStatus


class PostgresHealthOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    status: HealthStatus
    database: DatabaseStatus
    latency_ms: float | None = None


class HttpSubsystemHealthOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    status: HealthStatus
    reachable: bool
    url: str
    http_status: int | None = None
    latency_ms: float | None = None


class LlmSubsystemHealthOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    status: HealthStatus
    paid_provider_available: bool
    offline_fallback: bool
    providers: list[ProviderSnapshotOut] = Field(default_factory=list)
    usage_matrix: KeyUsageMatrix


class KnowledgeBaseHealthOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    status: HealthStatus
    documents: int = Field(ge=0)
    chunks: int = Field(ge=0)
    version: str
    embedding_provider: EmbeddingProviderName
    embedding_dimension: int = Field(ge=1)


class RuntimeHealthOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    status: ReadinessStatus
    sessions: SessionStoreSnapshotOut
    cache: AnswerCacheSnapshotOut
    rate_limit: RateLimiterSnapshotOut
    request_gate: ConcurrencyGateSnapshotOut


class DetailedHealthOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    status: HealthStatus
    app_name: str
    org_name: str
    version: str
    environment: CcsEnvMode
    support_email: str
    postgres: PostgresHealthOut
    supabase_auth: HttpSubsystemHealthOut
    supabase_storage: HttpSubsystemHealthOut
    llm: LlmSubsystemHealthOut
    knowledge_base: KnowledgeBaseHealthOut
    runtime: RuntimeHealthOut
