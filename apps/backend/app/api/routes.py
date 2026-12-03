"""Public API routes for the agents.

``POST /api/v1/chat`` is the single entry point used by the conversational portal client:

* complaint intent (or an active complaint session) -> conversational Complaint Agent;
* question / greeting / emergency intent           -> RAG Agent (Arabic answer + sources).

Both paths are human-in-the-loop: a ticket is only created after the citizen confirms, and it
starts as ``Pending``.

Load protection: a per-client sliding window returns ``429`` and a bounded in-flight gate
returns ``503``, both with ``Retry-After`` and an Arabic message. Neither can produce a 500.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Request, Response

from app.schemas.chat import ChatRequest, ChatResponse, ChatTicketOut, ReviewRequest
from app.schemas.system import (
    AdminStatusOut,
    AnswerCacheSnapshotOut,
    ConcurrencyGateSnapshotOut,
    IngestStatsOut,
    KnowledgeStatusOut,
    KnowledgeSummaryOut,
    LlmGatewaySnapshotOut,
    RateLimiterSnapshotOut,
    SessionStoreSnapshotOut,
)
from app.services.observability import log_request, reset_trace, start_trace
from app.services.runtime import get_runtime
from app.services.ticket_store import InvalidStatusTransition, to_public_dict

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1", tags=["agents"])

TicketIdPath = Annotated[str, Path(min_length=1, max_length=64)]

BUSY_RATE_LIMIT = "عدد الطلبات كبير حاليًا. يُرجى المحاولة بعد قليل."
BUSY_OVERLOAD = "الخدمة مشغولة حاليًا. يُرجى المحاولة بعد لحظات."
INTERNAL_FALLBACK = "تعذّر إكمال الطلب الآن. يُرجى المحاولة مرة أخرى بعد قليل."


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, http_request: Request, response: Response) -> ChatResponse:
    runtime = get_runtime()

    client_id = request.user_id or _client_id(http_request)
    allowed, retry_after = runtime.rate_limiter.allow(client_id)
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail=BUSY_RATE_LIMIT,
            headers={"Retry-After": str(int(max(1, retry_after)))},
        )

    acquired = await asyncio.to_thread(
        runtime.request_gate.acquire, runtime.settings.api_queue_timeout_seconds
    )
    if not acquired:
        raise HTTPException(
            status_code=503,
            detail=BUSY_OVERLOAD,
            headers={"Retry-After": "2"},
        )

    trace = start_trace()
    try:
        result = await asyncio.to_thread(
            runtime.chat, request.message, request.session_id, request.user_id
        )
    except Exception:  # noqa: BLE001 - a request must never surface a 500/stack trace
        logger.error("chat failed type=%s request_id=%s", "UnhandledError", trace.request_id)
        raise HTTPException(status_code=503, detail=INTERNAL_FALLBACK) from None
    finally:
        runtime.request_gate.release()

    log_request(
        trace,
        path="/api/v1/chat",
        type=result.get("type"),
        stage=result.get("stage"),
    )
    response.headers["X-Request-ID"] = trace.request_id
    reset_trace()
    return ChatResponse.model_validate(result)


def _client_id(request: Request) -> str:
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


@router.get("/chat/tickets", response_model=list[ChatTicketOut])
async def list_tickets() -> list[ChatTicketOut]:
    return [
        ChatTicketOut.model_validate(to_public_dict(ticket))
        for ticket in get_runtime().ticket_store.list()
    ]


@router.get("/chat/tickets/{ticket_id}", response_model=ChatTicketOut)
async def get_ticket(ticket_id: TicketIdPath) -> ChatTicketOut:
    ticket = get_runtime().ticket_store.get(ticket_id)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return ChatTicketOut.model_validate(to_public_dict(ticket))


@router.post("/chat/tickets/{ticket_id}/review", response_model=ChatTicketOut)
async def review_ticket(ticket_id: TicketIdPath, request: ReviewRequest) -> ChatTicketOut:
    store = get_runtime().ticket_store
    ticket = store.get(ticket_id)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    try:
        updated = store.update_status(ticket_id, request.status)
    except InvalidStatusTransition as exc:
        raise HTTPException(
            status_code=409,
            detail=f"انتقال حالة غير مسموح به: {exc}",
        ) from exc
    if request.reviewer_note and updated:
        updated = store.add_note(ticket_id, f"REVIEWER:{request.reviewer_note}")
    assert updated is not None
    return ChatTicketOut.model_validate(to_public_dict(updated))


@router.get("/knowledge/status", response_model=KnowledgeStatusOut)
async def knowledge_status() -> KnowledgeStatusOut:
    runtime = get_runtime()
    return KnowledgeStatusOut(
        documents=len(runtime.knowledge_base.documents),
        chunks=runtime.knowledge_base.chunk_count,
        embedding_provider=runtime.settings.embedding_provider,  # type: ignore[arg-type]
        embedding_dimension=runtime.settings.embedding_dimension,
        version=runtime.knowledge_base.version,
        ingest=IngestStatsOut.model_validate(runtime.knowledge_stats),
    )


@router.get("/admin/status", response_model=AdminStatusOut)
async def admin_status() -> AdminStatusOut:
    """Provider/key counts and load counters. Never contains keys or complaint text."""
    snap = get_runtime().admin_status()
    return AdminStatusOut(
        env=snap["env"],
        degraded=snap["degraded"],
        llm=LlmGatewaySnapshotOut.model_validate(snap["llm"]),
        sessions=SessionStoreSnapshotOut.model_validate(snap["sessions"]),
        cache=AnswerCacheSnapshotOut.model_validate(snap["cache"]),
        rate_limit=RateLimiterSnapshotOut.model_validate(snap["rate_limit"]),
        request_gate=ConcurrencyGateSnapshotOut.model_validate(snap["request_gate"]),
        tickets=snap["tickets"],
        knowledge=KnowledgeSummaryOut.model_validate(snap["knowledge"]),
    )
