"""One LLM gateway used by every agent, delegating to ProviderFactory + MultiKeyRouter.

Preserves the backwards-compatible ``complete(system, user)``, ``ProviderRuntime``,
``KeyPool``, ``BudgetTracker``, and ``build_gateway(settings)`` API while routing
across Gemini, Groq, and OpenAI-compatible keys via ``MultiKeyRouter``.
"""

from __future__ import annotations

import logging
import threading
import time
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, Protocol

from app.ai.providers import default_factory
from app.ai.providers.base import ProviderKeyConfig, ProviderResponse
from app.ai.providers.registry import ProviderFactory
from app.ai.router import (
    PLACEHOLDER_KEYS,
    KeyHealth,
    KeyPool,
    KeyUsageMatrix,
    MultiKeyRouter,
    _RouterSlot,
    configs_from_settings,
    split_keys,
)
from app.config import Settings
from app.domain.types import BudgetSnapshotDict, LlmGatewaySnapshotDict, ProviderSnapshotDict
from app.errors.catalog import AllProviderKeysExhaustedError
from app.services.observability import RequestTrace, current_trace
from app.services.offline_llm import GroundedTemplateLLM, OfflineToolLLM

logger = logging.getLogger(__name__)

# Reasons recorded in the trace / logs. Stable codes, no free text.
REASON_NO_PROVIDER = "no_provider_configured"
REASON_ALL_COOLING = "all_keys_cooling"
REASON_PROVIDER_ERROR = "provider_error"
REASON_BUDGET = "budget_exceeded"
REASON_BUSY = "concurrency_limit"
REASON_OFFLINE = "offline_fallback"


def estimate_tokens(text: str) -> int:
    """Cheap deterministic estimate (Arabic is close to 3 characters per token)."""
    return max(1, len(text or "") // 3)


class ChatClient(Protocol):
    def complete(self, system: str, user: str) -> str: ...


ClientFactory = Callable[["ProviderConfig", str], ChatClient]


@dataclass(frozen=True)
class ProviderConfig:
    name: str
    model: str
    base_url: str
    keys: tuple[str, ...]
    timeout_seconds: float = 30.0
    max_tokens: int = 1024


class BudgetTracker:
    """Daily request/token budgets. Estimates only, reset at UTC midnight."""

    def __init__(
        self,
        *,
        global_tokens: int,
        user_tokens: int,
        global_requests: int,
        user_requests: int,
        day_provider: Callable[[], str] | None = None,
    ) -> None:
        self.global_tokens = max(0, global_tokens)
        self.user_tokens = max(0, user_tokens)
        self.global_requests = max(0, global_requests)
        self.user_requests = max(0, user_requests)
        self._day = day_provider or (lambda: datetime.now(UTC).date().isoformat())
        self._lock = threading.Lock()
        self._current_day = self._day()
        self._global = {"requests": 0, "tokens": 0}
        self._users: dict[str, dict[str, int]] = {}

    def _rollover(self) -> None:
        today = self._day()
        if today != self._current_day:
            self._current_day = today
            self._global = {"requests": 0, "tokens": 0}
            self._users.clear()

    def allows(self, user_id: str | None, tokens: int) -> bool:
        with self._lock:
            self._rollover()
            if self._global["requests"] >= self.global_requests:
                return False
            if self._global["tokens"] + tokens > self.global_tokens:
                return False
            if user_id:
                usage = self._users.get(user_id, {"requests": 0, "tokens": 0})
                if usage["requests"] >= self.user_requests:
                    return False
                if usage["tokens"] + tokens > self.user_tokens:
                    return False
            return True

    def record(self, user_id: str | None, tokens: int) -> None:
        with self._lock:
            self._rollover()
            self._global["requests"] += 1
            self._global["tokens"] += tokens
            if user_id:
                usage = self._users.setdefault(user_id, {"requests": 0, "tokens": 0})
                usage["requests"] += 1
                usage["tokens"] += tokens

    def snapshot(self) -> BudgetSnapshotDict:
        with self._lock:
            self._rollover()
            return {
                "day": self._current_day,
                "global_requests": self._global["requests"],
                "global_tokens": self._global["tokens"],
                "tracked_users": len(self._users),
            }


@dataclass
class ProviderRuntime:
    config: ProviderConfig
    factory: ClientFactory
    pool: KeyPool
    _clients: dict[int, ChatClient] = field(default_factory=dict)
    _lock: threading.Lock = field(default_factory=threading.Lock)

    def client(self, index: int) -> ChatClient:
        with self._lock:
            client = self._clients.get(index)
            if client is None:
                client = self.factory(self.config, self.pool.keys[index])
                self._clients[index] = client
            return client


def _slots_from_runtimes(providers: list[ProviderRuntime]) -> list[_RouterSlot]:
    slots: list[_RouterSlot] = []
    idx = 0
    for runtime in providers:
        for key_idx, key in enumerate(runtime.pool.keys):
            cfg = ProviderKeyConfig(
                provider=runtime.config.name or "openai_compat",
                model=runtime.config.model,
                api_key=key or "stub",
                base_url=runtime.config.base_url or None,
                timeout_seconds=max(0.1, float(runtime.config.timeout_seconds)),
                max_tokens=max(1, int(runtime.config.max_tokens)),
                label=runtime.config.name,
            )
            health = runtime.pool._health[key_idx]
            slots.append(
                _RouterSlot(
                    index=idx,
                    config=cfg,
                    health=health,
                    client_loader=lambda rt=runtime, ki=key_idx: rt.client(ki),  # type: ignore[arg-type, return-value]
                )
            )
            idx += 1
    return slots


class LLMGateway:
    """Gateway with multi-provider rotation, circuits, budgets, and offline fallback."""

    def __init__(
        self,
        providers: Sequence[ProviderRuntime | ProviderKeyConfig],
        *,
        offline: ChatClient | None = None,
        budget: BudgetTracker | None = None,
        factory: ProviderFactory = default_factory,
        max_attempts: int = 3,
        backoff_base_seconds: float = 0.25,
        backoff_max_seconds: float = 3.0,
        max_input_tokens: int = 6000,
        max_tokens: int = 1024,
        max_concurrent_calls: int = 8,
        queue_timeout_seconds: float = 5.0,
        failure_threshold: int = 3,
        circuit_open_seconds: float = 30.0,
        auth_cooldown_seconds: float = 300.0,
        retry_after_default_seconds: float = 5.0,
        sleeper: Callable[[float], None] = time.sleep,
        now_fn: Callable[[], float] = time.monotonic,
    ) -> None:
        self.offline = offline
        self.budget = budget
        self.max_attempts = max(1, max_attempts)
        self.backoff_base_seconds = max(0.0, backoff_base_seconds)
        self.backoff_max_seconds = max(0.0, backoff_max_seconds)
        self.max_input_tokens = max(256, max_input_tokens)
        self.max_tokens = max(64, max_tokens)
        self._sleep = sleeper
        self._now = now_fn
        self._semaphore = threading.BoundedSemaphore(max(1, max_concurrent_calls))
        self.queue_timeout_seconds = max(0.0, queue_timeout_seconds)
        self._lock = threading.Lock()
        self.calls = 0
        self.failures = 0
        self.offline_calls = 0

        items = list(providers)
        if items and all(isinstance(p, ProviderKeyConfig) for p in items):
            configs: list[ProviderKeyConfig] = [p for p in items if isinstance(p, ProviderKeyConfig)]
            self.providers: list[ProviderRuntime] = []
            self.router = MultiKeyRouter(
                configs,
                factory=factory,
                failure_threshold=failure_threshold,
                circuit_open_seconds=circuit_open_seconds,
                auth_cooldown_seconds=auth_cooldown_seconds,
                retry_after_default_seconds=retry_after_default_seconds,
                max_attempts=self.max_attempts,
                backoff_base_seconds=self.backoff_base_seconds,
                backoff_max_seconds=self.backoff_max_seconds,
                now_fn=self._now,
                sleeper=self._sleep,
            )
        else:
            runtimes = [p for p in items if isinstance(p, ProviderRuntime)]
            self.providers = runtimes
            self.router = MultiKeyRouter(
                (),
                factory=factory,
                max_attempts=self.max_attempts,
                backoff_base_seconds=self.backoff_base_seconds,
                backoff_max_seconds=self.backoff_max_seconds,
                now_fn=self._now,
                sleeper=self._sleep,
                prebuilt_slots=_slots_from_runtimes(runtimes),
            )

    @classmethod
    def from_configs(
        cls,
        configs: Sequence[ProviderKeyConfig],
        **kwargs: Any,
    ) -> LLMGateway:
        """Build a gateway directly from an ordered list of ``ProviderKeyConfig``."""
        return cls(list(configs), **kwargs)

    @classmethod
    def from_settings(cls, settings: Settings, **kwargs: Any) -> LLMGateway:
        """Build a configured gateway from ``Settings``."""
        return build_gateway(settings, **kwargs)

    # ------------------------------------------------------------- public API
    def complete(self, system: str, user: str, *, user_id: str | None = None) -> str:
        trace = current_trace() or RequestTrace()
        user_id = user_id or trace.user_id
        prompt_tokens = estimate_tokens(system) + estimate_tokens(user) + self.max_tokens

        if self.budget is not None and not self.budget.allows(user_id, prompt_tokens):
            return self._degrade(system, user, trace, REASON_BUDGET, user_id)

        if not self._semaphore.acquire(timeout=self.queue_timeout_seconds):
            return self._degrade(system, user, trace, REASON_BUSY, user_id)
        try:
            trimmed = self._trim(system, user, trace)
            result = self._call_chain(trimmed[0], trimmed[1], trace, user_id)
            if result is not None:
                return result
            reason = trace.fallback_reason or REASON_PROVIDER_ERROR
            return self._offline(system, user, trace, reason, user_id)
        finally:
            self._semaphore.release()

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
    ) -> ProviderResponse:
        """Structured provider call raising ``AllProviderKeysExhaustedError`` if all keys fail."""
        trace = current_trace() or RequestTrace()
        return self.router.generate(
            messages=messages,
            system_prompt=system_prompt,
            tools=tools,
            tool_choice=tool_choice,
            response_schema=response_schema,
            temperature=temperature,
            max_tokens=max_tokens,
            on_attempt=trace.note_provider,
            on_retry=trace.note_retry,
        )

    def usage_matrix(self) -> KeyUsageMatrix:
        """Return the current per-key usage and circuit matrix."""
        return self.router.usage_matrix()

    def snapshot(self) -> LlmGatewaySnapshotDict:
        with self._lock:
            calls, failures, offline = self.calls, self.failures, self.offline_calls
        provider_views: list[ProviderSnapshotDict] = (
            [
                {
                    "name": provider.config.name,
                    "model": provider.config.model,
                    **provider.pool.snapshot(),
                }
                for provider in self.providers
            ]
            if self.providers
            else self.router.provider_snapshots()
        )
        return {
            "calls": calls,
            "failures": failures,
            "offline_calls": offline,
            "providers": provider_views,
            "usage_matrix": self.router.usage_matrix().model_dump(mode="json"),  # type: ignore[typeddict-item]
            "budget": self.budget.snapshot() if self.budget else None,
            "offline_available": self.offline is not None,
        }

    # ------------------------------------------------------------- internals
    def _call_chain(
        self, system: str, user: str, trace: RequestTrace, user_id: str | None
    ) -> str | None:
        if not self.router.has_keys:
            trace.degrade(REASON_NO_PROVIDER)
            return None

        try:
            response = self.router.generate(
                messages=[{"role": "user", "content": user}],
                system_prompt=system,
                on_attempt=trace.note_provider,
                on_retry=trace.note_retry,
            )
        except AllProviderKeysExhaustedError as exc:
            with self._lock:
                self.failures += 1
            reason = str(exc.details.get("reason") or REASON_PROVIDER_ERROR)
            trace.degrade(reason)
            return None

        text = response.text
        if not isinstance(text, str):
            return None
        self._record_call(trace, user_id, system, user, text, degraded=False)
        return text

    def _degrade(
        self,
        system: str,
        user: str,
        trace: RequestTrace,
        reason: str,
        user_id: str | None,
    ) -> str:
        trace.degrade(reason)
        return self._offline(system, user, trace, reason, user_id)

    def _offline(
        self,
        system: str,
        user: str,
        trace: RequestTrace,
        reason: str,
        user_id: str | None,
    ) -> str:
        trace.degrade(reason)
        if self.offline is None:
            return ""
        with self._lock:
            self.offline_calls += 1
        try:
            text = self.offline.complete(system, user)
        except Exception:  # noqa: BLE001 - offline mode is the last line of defence
            logger.warning("offline fallback failed type=%s", "OfflineError")
            return ""
        self._record_call(trace, user_id, system, user, text, degraded=True)
        return text

    def _record_call(
        self,
        trace: RequestTrace,
        user_id: str | None,
        system: str,
        user: str,
        answer: str,
        *,
        degraded: bool,
    ) -> None:
        tokens = estimate_tokens(system) + estimate_tokens(user) + estimate_tokens(answer)
        if not degraded:
            if self.budget is not None:
                self.budget.record(user_id, tokens)
            with self._lock:
                self.calls += 1
        trace.note_tokens(tokens)
        if degraded:
            trace.degrade(trace.fallback_reason or REASON_OFFLINE)

    def _trim(self, system: str, user: str, trace: RequestTrace) -> tuple[str, str]:
        budget = self.max_input_tokens - estimate_tokens(system)
        if budget <= 0:
            return system[: self.max_input_tokens * 3], ""
        if estimate_tokens(user) <= budget:
            return system, user
        keep = max(1, budget) * 3
        head = user[: int(keep * 0.7)]
        tail = user[-int(keep * 0.3) :] if keep > 4 else ""
        logger.warning("llm prompt trimmed tokens_estimate=%s", estimate_tokens(user))
        trace.note_tokens(estimate_tokens(user) - estimate_tokens(head + tail))
        return system, f"{head}\n...\n{tail}"


# --------------------------------------------------------------------------- builders
def _nim_factory(config: ProviderConfig, key: str) -> ChatClient:
    from app.agents.complaint_agent.nim_client import NvidiaNimClient

    return NvidiaNimClient(
        api_key=key,
        model=config.model,
        base_url=config.base_url,
        timeout_seconds=config.timeout_seconds,
        max_tokens=config.max_tokens,
    )


def build_gateway(
    settings: Settings,
    *,
    now_fn: Callable[[], float] = time.monotonic,
    sleeper: Callable[[float], None] = time.sleep,
) -> LLMGateway:
    """Build the gateway from settings using ProviderFactory + MultiKeyRouter."""
    configs = configs_from_settings(settings)

    offline = None
    if settings.llm_offline_fallback:
        offline = OfflineToolLLM(GroundedTemplateLLM())

    budget = BudgetTracker(
        global_tokens=settings.llm_global_daily_token_budget,
        user_tokens=settings.llm_user_daily_token_budget,
        global_requests=settings.llm_global_daily_request_budget,
        user_requests=settings.llm_user_daily_request_budget,
    )

    return LLMGateway(
        configs,
        offline=offline,
        budget=budget,
        max_attempts=settings.llm_max_attempts,
        backoff_base_seconds=settings.llm_backoff_base_seconds,
        backoff_max_seconds=settings.llm_backoff_max_seconds,
        max_input_tokens=settings.llm_max_input_tokens,
        max_tokens=settings.llm_max_tokens,
        max_concurrent_calls=settings.llm_max_concurrent_calls,
        queue_timeout_seconds=settings.llm_queue_timeout_seconds,
        failure_threshold=settings.llm_circuit_failure_threshold,
        circuit_open_seconds=settings.llm_circuit_open_seconds,
        auth_cooldown_seconds=settings.llm_auth_cooldown_seconds,
        retry_after_default_seconds=settings.llm_retry_after_default_seconds,
        sleeper=sleeper,
        now_fn=now_fn,
    )


__all__ = [
    "BudgetTracker",
    "ChatClient",
    "ClientFactory",
    "KeyHealth",
    "KeyPool",
    "KeyUsageMatrix",
    "LLMGateway",
    "PLACEHOLDER_KEYS",
    "ProviderConfig",
    "ProviderRuntime",
    "REASON_ALL_COOLING",
    "REASON_BUDGET",
    "REASON_BUSY",
    "REASON_NO_PROVIDER",
    "REASON_OFFLINE",
    "REASON_PROVIDER_ERROR",
    "build_gateway",
    "estimate_tokens",
    "split_keys",
]
