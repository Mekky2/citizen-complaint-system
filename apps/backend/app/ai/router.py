"""Multi-provider, multi-key router with circuit breakers, cost-tier fallback, and KeyUsageMatrix."""

from __future__ import annotations

import json
import logging
import random
import threading
import time
from collections.abc import Callable, Mapping, Sequence
from typing import Any

from pydantic import BaseModel, ConfigDict, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.ai.providers import default_factory
from app.ai.providers.base import (
    LLMProvider,
    ProviderCallError,
    ProviderKeyConfig,
    ProviderResponse,
    classify_http_failure,
    mask_api_key,
)
from app.ai.providers.registry import ProviderFactory
from app.domain.types import (
    CircuitState,
    CostTier,
    KeyPoolSnapshotDict,
    ProviderSnapshotDict,
    cost_tier_rank,
)
from app.errors.catalog import AllProviderKeysExhaustedError

logger = logging.getLogger(__name__)

PLACEHOLDER_KEYS: frozenset[str] = frozenset(
    {"", "changeme", "your-nvidia-nim-api-key", "replace-me", "placeholder"}
)
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile"


def split_keys(*values: str) -> tuple[str, ...]:
    """Flatten comma-separated key lists, dropping placeholders and duplicates."""
    seen: list[str] = []
    for value in values:
        for raw in (value or "").split(","):
            key = raw.strip()
            if not key or key.lower() in PLACEHOLDER_KEYS or key in seen:
                continue
            seen.append(key)
    return tuple(seen)


class ProviderKeyEnvSettings(BaseSettings):
    """Typed pydantic-settings overlay for multi-provider key env vars."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    llm_keys_json: str = ""
    gemini_api_keys: str = ""
    gemini_api_key: str = ""
    gemini_model: str = ""
    groq_api_keys: str = ""
    groq_api_key: str = ""
    groq_model: str = ""


def _read_setting(settings: Any, attr: str, default: Any = "") -> Any:
    val = getattr(settings, attr, None)
    if val is not None:
        return val
    extra = getattr(settings, "model_extra", None)
    if isinstance(extra, Mapping) and attr in extra:
        return extra[attr]
    return default


def _resolve_provider_overlay(settings: Any) -> ProviderKeyEnvSettings | None:
    if any(
        getattr(settings, name, None) is not None
        for name in ("llm_keys_json", "gemini_api_keys", "gemini_api_key", "groq_api_keys", "groq_api_key")
    ):
        return None
    fields_set = getattr(settings, "model_fields_set", None)
    if fields_set:
        if fields_set == {"llm_api_key", "llm_api_keys"} and not (
            getattr(settings, "llm_api_key", "") or getattr(settings, "llm_api_keys", "")
        ):
            # Respect explicit offline-only Settings(llm_api_key="", llm_api_keys="") construction.
            return None
        # Explicit Settings(...) in tests reads process env only, avoiding host .env leakage.
        return ProviderKeyEnvSettings(_env_file=None)
    return ProviderKeyEnvSettings()


def _normalize_provider_name(raw_name: str) -> str:
    cleaned = (raw_name or "").strip().lower()
    if cleaned in ("", "nvidia_nim", "nim", "openai", "openai_compat"):
        return "openai_compat"
    return cleaned


def parse_keys_json(raw: str | Sequence[Mapping[str, Any]]) -> list[ProviderKeyConfig]:
    """Parse ``LLM_KEYS_JSON`` string or sequence into validated ``ProviderKeyConfig`` items."""
    if not raw:
        return []
    parsed: Any = json.loads(raw) if isinstance(raw, str) else raw
    if not isinstance(parsed, Sequence) or isinstance(parsed, str | bytes):
        raise ValueError("LLM_KEYS_JSON must decode to a JSON array of key config objects")
    configs: list[ProviderKeyConfig] = []
    for item in parsed:
        if not isinstance(item, Mapping):
            raise ValueError("Each LLM_KEYS_JSON entry must be an object")
        raw_key = str(item.get("api_key") or "").strip()
        if not raw_key or raw_key.lower() in PLACEHOLDER_KEYS:
            continue
        data = dict(item)
        data["provider"] = _normalize_provider_name(str(data.get("provider") or "openai_compat"))
        configs.append(ProviderKeyConfig.model_validate(data))
    return configs


def configs_from_settings(settings: Any) -> list[ProviderKeyConfig]:
    """Build ordered ``ProviderKeyConfig`` list from Settings attributes without raw env reads."""
    configs: list[ProviderKeyConfig] = []
    seen: set[tuple[str, str, str]] = set()
    overlay = _resolve_provider_overlay(settings)

    def _read(attr: str, default: Any = "") -> Any:
        val = _read_setting(settings, attr, None)
        if val is not None:
            return val
        if overlay is not None:
            return getattr(overlay, attr, default)
        return default

    def _add(cfg: ProviderKeyConfig) -> None:
        identity = (cfg.provider, cfg.model, cfg.api_key)
        if identity in seen:
            return
        seen.add(identity)
        configs.append(cfg)

    raw_json = _read("llm_keys_json", "")
    if raw_json:
        for cfg in parse_keys_json(raw_json):
            _add(cfg)

    max_call = min(
        float(_read("llm_timeout_seconds", 30.0) or 30.0),
        float(_read("llm_max_call_seconds", 30.0) or 30.0),
    )
    timeout = max(1.0, max_call)
    max_tokens = int(_read("llm_max_tokens", 1024) or 1024)

    gemini_model = str(_read("gemini_model", "") or DEFAULT_GEMINI_MODEL)
    for key in split_keys(
        str(_read("gemini_api_keys", "") or ""),
        str(_read("gemini_api_key", "") or ""),
    ):
        _add(
            ProviderKeyConfig(
                provider="gemini",
                model=gemini_model,
                api_key=key,
                timeout_seconds=timeout,
                max_tokens=max_tokens,
                cost_tier="free",
                label="gemini",
            )
        )

    groq_model = str(_read("groq_model", "") or DEFAULT_GROQ_MODEL)
    for key in split_keys(
        str(_read("groq_api_keys", "") or ""),
        str(_read("groq_api_key", "") or ""),
    ):
        _add(
            ProviderKeyConfig(
                provider="groq",
                model=groq_model,
                api_key=key,
                timeout_seconds=timeout,
                max_tokens=max_tokens,
                cost_tier="free",
                label="groq",
            )
        )

    primary_raw_provider = str(_read("llm_provider", "nvidia_nim") or "nvidia_nim")
    primary_provider = _normalize_provider_name(primary_raw_provider)
    primary_model = str(_read("llm_model", "") or "gpt-4o-mini")
    primary_base_url = str(_read("llm_base_url", "") or "") or None
    for key in split_keys(
        str(_read("llm_api_keys", "") or ""),
        str(_read("llm_api_key", "") or ""),
    ):
        _add(
            ProviderKeyConfig(
                provider=primary_provider,
                model=primary_model,
                api_key=key,
                base_url=primary_base_url,
                timeout_seconds=timeout,
                max_tokens=max_tokens,
                cost_tier="free",
                label=primary_raw_provider,
            )
        )

    secondary_model = str(_read("llm_secondary_model", "") or "")
    secondary_base_url = str(_read("llm_secondary_base_url", "") or "")
    secondary_keys = split_keys(str(_read("llm_secondary_api_keys", "") or ""))
    if secondary_keys and secondary_model and secondary_base_url:
        secondary_timeout = max(
            1.0, float(_read("llm_secondary_timeout_seconds", 60.0) or 60.0)
        )
        secondary_label = str(_read("llm_secondary_name", "secondary") or "secondary")
        for key in secondary_keys:
            _add(
                ProviderKeyConfig(
                    provider="openai_compat",
                    model=secondary_model,
                    api_key=key,
                    base_url=secondary_base_url,
                    timeout_seconds=secondary_timeout,
                    max_tokens=max_tokens,
                    cost_tier="low",
                    label=secondary_label,
                )
            )

    return configs


class KeyUsageEntry(BaseModel):
    """Per-key telemetry and circuit status snapshot (masked key fingerprint only)."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    provider: str
    key_fingerprint: str
    model: str
    cost_tier: CostTier
    label: str = ""
    requests_total: int = Field(default=0, ge=0)
    requests_succeeded: int = Field(default=0, ge=0)
    tool_calls_total: int = Field(default=0, ge=0)
    tokens_in: int = Field(default=0, ge=0)
    tokens_out: int = Field(default=0, ge=0)
    rate_limit_hits: int = Field(default=0, ge=0)
    unavailable_503_hits: int = Field(default=0, ge=0)
    auth_errors: int = Field(default=0, ge=0)
    circuit_state: CircuitState = "closed"
    cooldown_remaining_seconds: float = Field(default=0.0, ge=0.0)


class KeyUsageMatrix(BaseModel):
    """Aggregated Pydantic v2 usage and health matrix across all configured keys."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    keys: tuple[KeyUsageEntry, ...]
    total_keys: int = Field(ge=0)
    available_keys: int = Field(ge=0)
    total_requests: int = Field(ge=0)
    total_succeeded: int = Field(ge=0)
    total_tokens_in: int = Field(ge=0)
    total_tokens_out: int = Field(ge=0)
    all_exhausted: bool


class KeyHealth:
    """Circuit breaker, cooldown, and usage counters for a single API key."""

    def __init__(
        self,
        key: str,
        *,
        threshold: int,
        open_seconds: float,
        auth_seconds: float,
        retry_after_default: float = 5.0,
    ) -> None:
        self.key = key
        self.threshold = max(1, threshold)
        self.open_seconds = max(0.0, open_seconds)
        self.auth_seconds = max(0.0, auth_seconds)
        self.retry_after_default = max(0.0, retry_after_default)
        self.state: CircuitState = "closed"
        self.failures = 0
        self.cooldown_until = 0.0
        self.open_until = 0.0
        self.successes = 0
        self.total_failures = 0
        self.last_status: int | None = None
        self.requests_total = 0
        self.tool_calls_total = 0
        self.tokens_in = 0
        self.tokens_out = 0
        self.rate_limit_hits = 0
        self.unavailable_503_hits = 0
        self.auth_errors = 0

    def is_available(self, now: float) -> bool:
        """Pure check used by status snapshots (no state transition)."""
        if now < self.cooldown_until:
            return False
        return not (self.state == "open" and now < self.open_until)

    def cooldown_remaining(self, now: float) -> float:
        """Return remaining seconds until cooldown/open window expires."""
        target = max(self.cooldown_until, self.open_until if self.state == "open" else 0.0)
        return max(0.0, round(target - now, 6))

    def available(self, now: float) -> bool:
        if not self.is_available(now):
            return False
        if self.state == "open":
            self.state = "half_open"
        return True

    def record_attempt(self) -> None:
        self.requests_total += 1

    def success(
        self,
        *,
        tokens_in: int = 0,
        tokens_out: int = 0,
        tool_calls: int = 0,
    ) -> None:
        self.state = "closed"
        self.failures = 0
        self.cooldown_until = 0.0
        self.open_until = 0.0
        self.successes += 1
        self.tokens_in += max(0, tokens_in)
        self.tokens_out += max(0, tokens_out)
        self.tool_calls_total += max(0, tool_calls)

    def failure(
        self,
        *,
        status: int | None,
        retry_after: float | None,
        now: float,
        category: str | None = None,
    ) -> None:
        self.failures += 1
        self.total_failures += 1
        self.last_status = status

        if status in (401, 403) or category == "auth_error":
            self.auth_errors += 1
            self.cooldown_until = now + self.auth_seconds
            self.open_until = self.cooldown_until
            self.state = "open"
            return

        delay = 0.0
        if status == 429 or category == "rate_limit_429":
            self.rate_limit_hits += 1
            delay = retry_after if retry_after is not None else self.retry_after_default
        elif status == 503 or category == "unavailable_503":
            self.unavailable_503_hits += 1
            if retry_after is not None:
                delay = retry_after

        if delay > 0:
            self.cooldown_until = max(self.cooldown_until, now + delay)

        if self.failures >= self.threshold:
            self.state = "open"
            self.open_until = max(now + self.open_seconds, self.cooldown_until)
            self.cooldown_until = self.open_until


class KeyPool:
    """Thread-safe round-robin over a provider's keys with injectable monotonic clock."""

    def __init__(
        self,
        keys: tuple[str, ...],
        health: list[KeyHealth],
        *,
        now_fn: Callable[[], float] = time.monotonic,
    ) -> None:
        self._health = health
        self._lock = threading.Lock()
        self._next = 0
        self._now = now_fn
        self.keys = keys

    @classmethod
    def build(
        cls,
        keys: tuple[str, ...],
        *,
        threshold: int,
        open_seconds: float,
        auth_seconds: float,
        retry_after_default: float = 5.0,
        now_fn: Callable[[], float] = time.monotonic,
    ) -> KeyPool:
        health = [
            KeyHealth(
                k,
                threshold=threshold,
                open_seconds=open_seconds,
                auth_seconds=auth_seconds,
                retry_after_default=retry_after_default,
            )
            for k in keys
        ]
        return cls(keys, health, now_fn=now_fn)

    def acquire(self, now: float | None = None) -> tuple[int, str] | None:
        current = self._now() if now is None else now
        with self._lock:
            total = len(self._health)
            for offset in range(total):
                index = (self._next + offset) % total
                if self._health[index].available(current):
                    self._next = (index + 1) % total
                    return index, self._health[index].key
            return None

    def success(
        self,
        index: int,
        *,
        tokens_in: int = 0,
        tokens_out: int = 0,
        tool_calls: int = 0,
    ) -> None:
        with self._lock:
            self._health[index].success(
                tokens_in=tokens_in,
                tokens_out=tokens_out,
                tool_calls=tool_calls,
            )

    def failure(
        self,
        index: int,
        *,
        status: int | None,
        retry_after: float | None,
        now: float | None = None,
        category: str | None = None,
    ) -> None:
        current = self._now() if now is None else now
        with self._lock:
            self._health[index].failure(
                status=status,
                retry_after=retry_after,
                now=current,
                category=category,
            )

    def snapshot(self) -> KeyPoolSnapshotDict:
        current = self._now()
        with self._lock:
            return {
                "keys_total": len(self._health),
                "keys_available": sum(1 for item in self._health if item.is_available(current)),
                "keys_open": sum(1 for item in self._health if item.state == "open"),
                "keys_half_open": sum(1 for item in self._health if item.state == "half_open"),
                "failures": sum(item.total_failures for item in self._health),
                "successes": sum(item.successes for item in self._health),
            }


class _RouterSlot:
    """Internal binding of a ProviderKeyConfig, its KeyHealth, and lazy client builder."""

    def __init__(
        self,
        *,
        index: int,
        config: ProviderKeyConfig,
        health: KeyHealth,
        client_loader: Callable[[], LLMProvider],
    ) -> None:
        self.index = index
        self.config = config
        self.health = health
        self._client_loader = client_loader
        self._client: LLMProvider | None = None

    def get_client(self) -> LLMProvider:
        if self._client is None:
            self._client = self._client_loader()
        return self._client


class MultiKeyRouter:
    """Rotates across healthy keys and providers, preferring lower cost tiers first."""

    def __init__(
        self,
        configs: Sequence[ProviderKeyConfig],
        *,
        factory: ProviderFactory = default_factory,
        failure_threshold: int = 3,
        circuit_open_seconds: float = 30.0,
        auth_cooldown_seconds: float = 300.0,
        retry_after_default_seconds: float = 5.0,
        max_attempts: int = 2,
        backoff_base_seconds: float = 0.25,
        backoff_max_seconds: float = 3.0,
        now_fn: Callable[[], float] = time.monotonic,
        sleeper: Callable[[float], None] = time.sleep,
        prebuilt_slots: list[_RouterSlot] | None = None,
    ) -> None:
        self._factory = factory
        self._now = now_fn
        self._sleep = sleeper
        self._max_attempts = max(1, max_attempts)
        self._backoff_base = max(0.0, backoff_base_seconds)
        self._backoff_max = max(0.0, backoff_max_seconds)
        self._lock = threading.Lock()
        self._tier_cursors: dict[CostTier, int] = {}

        if prebuilt_slots is not None:
            self._slots = prebuilt_slots
        else:
            self._slots = [
                _RouterSlot(
                    index=idx,
                    config=cfg,
                    health=KeyHealth(
                        cfg.api_key,
                        threshold=failure_threshold,
                        open_seconds=circuit_open_seconds,
                        auth_seconds=auth_cooldown_seconds,
                        retry_after_default=retry_after_default_seconds,
                    ),
                    client_loader=lambda c=cfg: factory.create(c),
                )
                for idx, cfg in enumerate(configs)
            ]

    @property
    def has_keys(self) -> bool:
        return bool(self._slots)

    def complete(self, system: str, user: str) -> str:
        """Convenience wrapper returning generated text or raising AllProviderKeysExhaustedError."""
        response = self.generate(
            messages=[{"role": "user", "content": user}],
            system_prompt=system,
        )
        return response.text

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
        on_attempt: Callable[[str], None] | None = None,
        on_retry: Callable[[], None] | None = None,
    ) -> ProviderResponse:
        """Route across all healthy keys & providers; raise only when every key is exhausted."""
        if not self._slots:
            raise AllProviderKeysExhaustedError(
                "No AI provider keys are configured.",
                details={"reason": "no_provider_configured", "total_keys": 0},
            )

        attempted = False
        saw_error = False
        for attempt in range(1, self._max_attempts + 1):
            tried_in_round: set[int] = set()
            wait_hint = 0.0

            while True:
                slot = self._pick_next_slot(tried_in_round)
                if slot is None:
                    break
                tried_in_round.add(slot.index)
                attempted = True
                if on_attempt is not None:
                    on_attempt(slot.config.label or slot.config.provider)

                try:
                    response = self._invoke_slot(
                        slot,
                        messages=messages,
                        system_prompt=system_prompt,
                        tools=tools,
                        tool_choice=tool_choice,
                        response_schema=response_schema,
                        temperature=temperature,
                        max_tokens=max_tokens,
                    )
                except ProviderCallError as exc:
                    saw_error = True
                    if exc.retry_after_seconds is not None:
                        wait_hint = max(wait_hint, float(exc.retry_after_seconds))
                    self._record_slot_failure(slot, exc)
                    logger.warning(
                        "router provider error provider=%s key=%s status=%s category=%s",
                        slot.config.provider,
                        slot.config.key_fingerprint,
                        exc.status_code,
                        exc.category,
                    )
                    continue
                except Exception as exc:  # noqa: BLE001
                    saw_error = True
                    wrapped = self._coerce_error(slot.config.provider, exc)
                    if wrapped.retry_after_seconds is not None:
                        wait_hint = max(wait_hint, float(wrapped.retry_after_seconds))
                    self._record_slot_failure(slot, wrapped)
                    logger.warning(
                        "router unexpected error provider=%s key=%s status=%s type=%s",
                        slot.config.provider,
                        slot.config.key_fingerprint,
                        wrapped.status_code,
                        type(exc).__name__,
                    )
                    continue

                self._record_slot_success(slot, response)
                return response

            if attempt < self._max_attempts:
                if on_retry is not None:
                    on_retry()
                self._sleep(max(self._backoff(attempt), wait_hint))

        matrix = self.usage_matrix()
        reason = "all_keys_cooling" if not attempted else "provider_error" if saw_error else "all_keys_exhausted"
        raise AllProviderKeysExhaustedError(
            details={
                "reason": reason,
                "attempted": attempted,
                "all_cooling": not attempted,
                "total_keys": matrix.total_keys,
                "keys": [entry.model_dump(mode="json") for entry in matrix.keys],
            }
        )

    def _pick_next_slot(self, tried_in_round: set[int]) -> _RouterSlot | None:
        now = self._now()
        with self._lock:
            by_tier: dict[CostTier, list[_RouterSlot]] = {}
            for slot in self._slots:
                by_tier.setdefault(slot.config.cost_tier, []).append(slot)

            for tier in sorted(by_tier, key=cost_tier_rank):
                tier_slots = by_tier[tier]
                total = len(tier_slots)
                start = self._tier_cursors.get(tier, 0) % total
                for offset in range(total):
                    pos = (start + offset) % total
                    candidate = tier_slots[pos]
                    if candidate.index in tried_in_round:
                        continue
                    if candidate.health.available(now):
                        candidate.health.record_attempt()
                        self._tier_cursors[tier] = (pos + 1) % total
                        return candidate
            return None

    @staticmethod
    def _invoke_slot(
        slot: _RouterSlot,
        *,
        messages: Sequence[Mapping[str, Any]],
        system_prompt: str | None,
        tools: Sequence[Mapping[str, Any]] | None,
        tool_choice: str | Mapping[str, Any] | None,
        response_schema: Mapping[str, Any] | None,
        temperature: float | None,
        max_tokens: int | None,
    ) -> ProviderResponse:
        client = slot.get_client()
        if tools is None and tool_choice is None and response_schema is None and len(messages) == 1:
            if not hasattr(client, "generate"):
                user_text = str(messages[0].get("content") or "")
                text = client.complete(system_prompt or "", user_text)
                return ProviderResponse(
                    text=text,
                    provider=slot.config.provider,
                    model=slot.config.model,
                )
        if hasattr(client, "generate"):
            return client.generate(
                messages=messages,
                system_prompt=system_prompt,
                tools=tools,
                tool_choice=tool_choice,
                response_schema=response_schema,
                temperature=temperature,
                max_tokens=max_tokens,
            )
        user_text = "\n".join(str(m.get("content") or "") for m in messages)
        text = client.complete(system_prompt or "", user_text)
        return ProviderResponse(
            text=text,
            provider=slot.config.provider,
            model=slot.config.model,
        )

    def _record_slot_success(self, slot: _RouterSlot, response: ProviderResponse) -> None:
        with self._lock:
            slot.health.success(
                tokens_in=response.tokens_in,
                tokens_out=response.tokens_out,
                tool_calls=len(response.tool_calls),
            )

    def _record_slot_failure(self, slot: _RouterSlot, exc: ProviderCallError) -> None:
        now = self._now()
        with self._lock:
            slot.health.failure(
                status=exc.status_code,
                retry_after=exc.retry_after_seconds,
                now=now,
                category=exc.category,
            )

    @staticmethod
    def _coerce_error(provider: str, exc: Exception) -> ProviderCallError:
        status = getattr(exc, "status_code", None)
        retry_after = getattr(exc, "retry_after_seconds", None)
        transient = bool(getattr(exc, "transient", False))
        return classify_http_failure(
            provider,
            status_code=status if isinstance(status, int) else None,
            retry_after_seconds=float(retry_after)
            if isinstance(retry_after, int | float)
            else None,
            is_timeout=transient and status is None,
            exc_type_name=type(exc).__name__,
        )

    def _backoff(self, attempt: int) -> float:
        raw = self._backoff_base * (2 ** (attempt - 1))
        jitter = random.uniform(0.0, self._backoff_base)
        return min(self._backoff_max, raw + jitter)

    def usage_matrix(self) -> KeyUsageMatrix:
        """Return an immutable snapshot of per-key usage, errors, and circuit states."""
        now = self._now()
        entries: list[KeyUsageEntry] = []
        with self._lock:
            available_count = 0
            for slot in self._slots:
                h = slot.health
                is_avail = h.is_available(now)
                if is_avail:
                    available_count += 1
                entries.append(
                    KeyUsageEntry(
                        provider=slot.config.provider,
                        key_fingerprint=slot.config.key_fingerprint or mask_api_key(h.key),
                        model=slot.config.model,
                        cost_tier=slot.config.cost_tier,
                        label=slot.config.label,
                        requests_total=h.requests_total,
                        requests_succeeded=h.successes,
                        tool_calls_total=h.tool_calls_total,
                        tokens_in=h.tokens_in,
                        tokens_out=h.tokens_out,
                        rate_limit_hits=h.rate_limit_hits,
                        unavailable_503_hits=h.unavailable_503_hits,
                        auth_errors=h.auth_errors,
                        circuit_state=h.state,
                        cooldown_remaining_seconds=h.cooldown_remaining(now),
                    )
                )

        return KeyUsageMatrix(
            keys=tuple(entries),
            total_keys=len(entries),
            available_keys=available_count,
            total_requests=sum(e.requests_total for e in entries),
            total_succeeded=sum(e.requests_succeeded for e in entries),
            total_tokens_in=sum(e.tokens_in for e in entries),
            total_tokens_out=sum(e.tokens_out for e in entries),
            all_exhausted=(available_count == 0),
        )

    def provider_snapshots(self) -> list[ProviderSnapshotDict]:
        """Group per-key stats by (label/provider, model) for readiness/admin snapshots."""
        now = self._now()
        grouped: dict[tuple[str, str], ProviderSnapshotDict] = {}
        with self._lock:
            for slot in self._slots:
                name = slot.config.label or slot.config.provider
                key = (name, slot.config.model)
                bucket = grouped.setdefault(
                    key,
                    {
                        "name": name,
                        "model": slot.config.model,
                        "keys_total": 0,
                        "keys_available": 0,
                        "keys_open": 0,
                        "keys_half_open": 0,
                        "failures": 0,
                        "successes": 0,
                    },
                )
                h = slot.health
                bucket["keys_total"] += 1
                if h.is_available(now):
                    bucket["keys_available"] += 1
                if h.state == "open":
                    bucket["keys_open"] += 1
                elif h.state == "half_open":
                    bucket["keys_half_open"] += 1
                bucket["failures"] += h.total_failures
                bucket["successes"] += h.successes
        return list(grouped.values())


__all__ = [
    "DEFAULT_GEMINI_MODEL",
    "DEFAULT_GROQ_MODEL",
    "KeyHealth",
    "KeyPool",
    "KeyUsageEntry",
    "KeyUsageMatrix",
    "MultiKeyRouter",
    "PLACEHOLDER_KEYS",
    "configs_from_settings",
    "parse_keys_json",
    "split_keys",
]
