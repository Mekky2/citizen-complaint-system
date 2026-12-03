"""System metadata, fast health, detailed subsystem health, and LLM usage endpoints."""

from __future__ import annotations

import time

import httpx
from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.ai.router import KeyUsageMatrix
from app.config import get_settings
from app.db import engine
from app.dependencies.auth import CurrentUser, require_role
from app.schemas.system import (
    AnswerCacheSnapshotOut,
    ConcurrencyGateSnapshotOut,
    DetailedHealthOut,
    HealthOut,
    HttpSubsystemHealthOut,
    KnowledgeBaseHealthOut,
    KnowledgeCountsOut,
    LlmSubsystemHealthOut,
    PostgresHealthOut,
    ProviderSnapshotOut,
    RateLimiterSnapshotOut,
    ReadinessLlmOut,
    ReadinessOut,
    RuntimeHealthOut,
    SessionStoreSnapshotOut,
    SystemInfoOut,
)
from app.services.runtime import get_runtime

router = APIRouter(tags=["system"])


def _check_db_via_main() -> bool:
    # Delegate through app.main so unit tests monkeypatching app.main.check_database_connection work.
    from app import main as main_module

    return bool(main_module.check_database_connection())


def _probe_postgres() -> PostgresHealthOut:
    started = time.perf_counter()
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        return PostgresHealthOut(status="ok", database="connected", latency_ms=latency_ms)
    except Exception:  # noqa: BLE001
        return PostgresHealthOut(status="unhealthy", database="unreachable", latency_ms=None)


def _probe_http_subsystem(url: str) -> HttpSubsystemHealthOut:
    started = time.perf_counter()
    try:
        resp = httpx.get(url, timeout=1.5)
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        reachable = resp.status_code < 500
        return HttpSubsystemHealthOut(
            status="ok" if reachable else "degraded",
            reachable=reachable,
            url=url,
            http_status=resp.status_code,
            latency_ms=latency_ms,
        )
    except httpx.HTTPError:
        return HttpSubsystemHealthOut(
            status="degraded",
            reachable=False,
            url=url,
            http_status=None,
            latency_ms=None,
        )


@router.get("/", response_model=SystemInfoOut)
def system_root() -> SystemInfoOut:
    settings = get_settings()
    db_ok = _check_db_via_main()
    return SystemInfoOut(
        app_name=settings.ccs_app_name,
        org_name=settings.ccs_org_name,
        version="1.0.0",
        environment=settings.ccs_env,
        status="ok" if db_ok else "degraded",
        database="connected" if db_ok else "unreachable",
        support_email=settings.ccs_support_email,
    )


@router.get("/health", response_model=HealthOut, tags=["health"])
def health() -> HealthOut:
    db_ok = _check_db_via_main()
    return HealthOut(
        status="ok" if db_ok else "degraded",
        database="connected" if db_ok else "unreachable",
    )


@router.get("/ready", response_model=ReadinessOut, tags=["system"])
def ready() -> JSONResponse:
    """Readiness: knowledge is loaded and the offline fallback is wired."""
    report = get_runtime().readiness()
    validated = ReadinessOut(
        status=report["status"],
        knowledge=KnowledgeCountsOut.model_validate(report["knowledge"]),
        llm=ReadinessLlmOut(
            providers=[ProviderSnapshotOut.model_validate(p) for p in report["llm"]["providers"]],
            paid_provider_available=report["llm"]["paid_provider_available"],
            offline_fallback=report["llm"]["offline_fallback"],
        ),
        sessions=SessionStoreSnapshotOut.model_validate(report["sessions"]),
        cache=AnswerCacheSnapshotOut.model_validate(report["cache"]),
    )
    status_code = 200 if validated.status == "ready" else 503
    return JSONResponse(status_code=status_code, content=validated.model_dump(mode="json"))


@router.get("/healths/details", response_model=DetailedHealthOut, tags=["health"])
def detailed_health() -> DetailedHealthOut:
    settings = get_settings()
    runtime = get_runtime()
    pg = _probe_postgres()

    supabase_base = settings.supabase_url.strip().rstrip("/")
    auth_health = _probe_http_subsystem(f"{supabase_base}/auth/v1/health")
    storage_health = _probe_http_subsystem(f"{supabase_base}/storage/v1/status")

    usage_matrix = runtime.gateway.usage_matrix()
    gateway_snapshot = runtime.gateway.snapshot()
    providers = [
        ProviderSnapshotOut.model_validate(p) for p in gateway_snapshot["providers"]
    ]
    paid_available = any(p.keys_available > 0 for p in providers)
    llm_status = (
        "ok"
        if (paid_available or settings.llm_offline_fallback)
        else "degraded"
    )

    docs_count = len(runtime.knowledge_base.documents)
    chunks_count = runtime.knowledge_base.chunk_count
    kb_status = "ok" if (docs_count > 0 and chunks_count > 0) else "degraded"

    readiness = runtime.readiness()
    admin_snap = runtime.admin_status()
    overall_status = (
        "ok"
        if (pg.status == "ok" and readiness["status"] == "ready")
        else "degraded"
    )

    return DetailedHealthOut(
        status=overall_status,
        app_name=settings.ccs_app_name,
        org_name=settings.ccs_org_name,
        version="1.0.0",
        environment=settings.ccs_env,
        support_email=settings.ccs_support_email,
        postgres=pg,
        supabase_auth=auth_health,
        supabase_storage=storage_health,
        llm=LlmSubsystemHealthOut(
            status=llm_status,
            paid_provider_available=paid_available,
            offline_fallback=settings.llm_offline_fallback,
            providers=providers,
            usage_matrix=usage_matrix,
        ),
        knowledge_base=KnowledgeBaseHealthOut(
            status=kb_status,
            documents=docs_count,
            chunks=chunks_count,
            version=str(runtime.knowledge_base.version),
            embedding_provider=settings.embedding_provider,  # type: ignore[arg-type]
            embedding_dimension=settings.embedding_dimension,
        ),
        runtime=RuntimeHealthOut(
            status=readiness["status"],
            sessions=SessionStoreSnapshotOut.model_validate(admin_snap["sessions"]),
            cache=AnswerCacheSnapshotOut.model_validate(admin_snap["cache"]),
            rate_limit=RateLimiterSnapshotOut.model_validate(admin_snap["rate_limit"]),
            request_gate=ConcurrencyGateSnapshotOut.model_validate(admin_snap["request_gate"]),
        ),
    )


@router.get("/api/v1/admin/llm-usage", response_model=KeyUsageMatrix, tags=["admin"])
def get_llm_usage(
    current_user: CurrentUser = Depends(
        require_role("admin", "super_admin", "supervisor", "reviewer")
    ),
) -> KeyUsageMatrix:
    return get_runtime().gateway.usage_matrix()
