"""Offline unit tests for Error-as-Truth, OCP providers, MultiKeyRouter, and KeyUsageMatrix."""

from __future__ import annotations

import json
from types import SimpleNamespace
from typing import Any

import groq
import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
from pydantic import BaseModel, Field, ValidationError

from app.agents.complaint_agent.nim_client import LLMProviderError
from app.ai.providers import (
    GeminiProvider,
    GroqProvider,
    OpenAICompatibleProvider,
    ProviderCallError,
    ProviderFactory,
    ProviderKeyConfig,
    ProviderResponse,
    default_factory,
    mask_api_key,
)
from app.ai.router import (
    KeyUsageMatrix,
    MultiKeyRouter,
    configs_from_settings,
    parse_keys_json,
)
from app.config import Settings
from app.domain.types import ErrorCodeStr, TicketCode, assert_never, coerce_error_code
from app.errors import (
    AllProviderKeysExhaustedError,
    AuthError,
    ConsistencyDeclinedError,
    DepartmentScopeForbiddenError,
    ErrorEnvelope,
    ProviderRateLimitError,
    ProviderUnavailableError,
    TicketNotFoundError,
    TicketTransitionError,
    ValidationFieldError,
    register_error_handlers,
)
from app.services.llm_gateway import LLMGateway


class FakeClock:
    def __init__(self, initial: float = 500.0) -> None:
        self.now = initial

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


# --------------------------------------------------------------------------- domain & errors
def test_domain_types_and_frozen_models():
    code = coerce_error_code("llm-002")
    assert code == ErrorCodeStr("LLM-002")
    ticket = TicketCode("K7M2QX4T")
    assert ticket == "K7M2QX4T"

    with pytest.raises(ValidationError):
        ProviderKeyConfig(
            provider="gemini",
            model="gemini-3.5-flash-lite",
            api_key="secret-key-1234",
            unknown_extra_field="boom",  # type: ignore[call-arg]
        )

    with pytest.raises(AssertionError):
        assert_never("unexpected", "Custom exhaustiveness error")  # type: ignore[arg-type]


class _ValidatePayload(BaseModel):
    national_id: str = Field(min_length=14, max_length=14)
    authority: str = Field(min_length=1)


def test_error_catalog_and_handlers_respect_dev_flag():
    is_dev = {"flag": False}
    app = FastAPI()
    register_error_handlers(app, is_dev_fn=lambda: is_dev["flag"])

    @app.post("/validate")
    def validate_route(body: _ValidatePayload) -> dict[str, str]:
        return {"authority": body.authority}

    @app.get("/domain-error")
    def domain_error_route() -> None:
        raise ProviderUnavailableError(
            internal_message="Gemini 503 UNAVAILABLE raw internal detail",
            details={"provider": "gemini"},
        )

    @app.get("/boom")
    def boom_route() -> None:
        raise RuntimeError("sensitive internal connection string")

    client = TestClient(app, raise_server_exceptions=False)

    # 1. Domain CcsAppError in non-dev mode: no traceback, no internal_message leak
    resp_domain = client.get("/domain-error")
    assert resp_domain.status_code == 503
    envelope = ErrorEnvelope.model_validate(resp_domain.json())
    assert envelope.error.code == "LLM-503"
    assert envelope.error.retryable is True
    assert envelope.error.debug_traceback is None
    assert "raw internal detail" not in envelope.error.message

    # 2. RequestValidationError preserves per-field violations & strips raw PII input
    secret_nid = "298123456"
    resp_val = client.post("/validate", json={"national_id": secret_nid, "authority": ""})
    assert resp_val.status_code == 422
    val_env = ErrorEnvelope.model_validate(resp_val.json())
    assert val_env.error.code == "VAL-422"
    violations = val_env.error.details["violations"]
    fields = {v["field"] for v in violations}
    assert fields == {"national_id", "authority"}
    assert secret_nid not in resp_val.text

    # 3. Unexpected Exception in non-dev mode hides debug_traceback
    resp_boom_prod = client.get("/boom")
    assert resp_boom_prod.status_code == 500
    boom_prod_env = ErrorEnvelope.model_validate(resp_boom_prod.json())
    assert boom_prod_env.error.debug_traceback is None
    assert "sensitive internal" not in boom_prod_env.error.message

    # 4. Unexpected Exception in dev mode attaches debug_traceback
    is_dev["flag"] = True
    resp_boom_dev = client.get("/boom")
    assert resp_boom_dev.status_code == 500
    boom_dev_env = ErrorEnvelope.model_validate(resp_boom_dev.json())
    assert boom_dev_env.error.debug_traceback is not None
    assert "RuntimeError: sensitive internal connection string" in boom_dev_env.error.debug_traceback


def test_all_catalog_exceptions_have_stable_codes():
    cases = [
        (AuthError(), "AUTH-001", 401, "authorization"),
        (DepartmentScopeForbiddenError(), "AUTH-002", 403, "department_id"),
        (TicketNotFoundError(), "TKT-001", 404, "ticket_id"),
        (TicketTransitionError(), "TKT-002", 409, "status"),
        (ConsistencyDeclinedError(), "AI-001", 409, "authority"),
        (ProviderUnavailableError(), "LLM-503", 503, "provider"),
        (ProviderRateLimitError(), "LLM-429", 429, "provider"),
        (AllProviderKeysExhaustedError(), "LLM-002", 503, "llm_keys"),
        (ValidationFieldError(field="description"), "VAL-001", 422, "description"),
    ]
    for err, expected_code, expected_status, expected_field in cases:
        assert err.code == expected_code
        assert err.status_code == expected_status
        assert err.field == expected_field


# --------------------------------------------------------------------------- providers & OCP
def test_provider_factory_ocp_registration():
    assert set(["gemini", "groq", "openai_compat"]).issubset(set(default_factory.registered()))

    class CustomEchoProvider:
        def __init__(self, cfg: ProviderKeyConfig) -> None:
            self.cfg = cfg

        def complete(self, system: str, user: str) -> str:
            return f"{system}:{user}"

        def generate(self, *, messages, system_prompt=None, **kwargs) -> ProviderResponse:
            return ProviderResponse(
                text=f"echo:{messages[-1]['content']}",
                provider=self.cfg.provider,
                model=self.cfg.model,
                tokens_in=5,
                tokens_out=3,
            )

    factory = ProviderFactory()
    factory.register("custom_echo", lambda cfg: CustomEchoProvider(cfg))
    cfg = ProviderKeyConfig(provider="custom_echo", model="echo-v1", api_key="key-abcd1234")
    router = MultiKeyRouter([cfg], factory=factory)
    resp = router.generate(messages=[{"role": "user", "content": "hello"}])
    assert resp.text == "echo:hello"
    assert resp.provider == "custom_echo"

    with pytest.raises(ValueError, match="Unsupported provider"):
        factory.create(ProviderKeyConfig(provider="unknown_x", model="m", api_key="k-123456"))


def test_gemini_provider_maps_tools_schema_and_503_unavailable():
    captured: dict[str, Any] = {}

    class FakeModels:
        def __init__(self, outcome: Any) -> None:
            self.outcome = outcome

        def generate_content(self, *, model: str, contents: Any, config: Any) -> Any:
            captured["model"] = model
            captured["contents"] = contents
            captured["config"] = config
            if isinstance(self.outcome, Exception):
                raise self.outcome
            return self.outcome

    fn_call = SimpleNamespace(name="classify_ticket", args={"category": "pipe_leak"})
    part = SimpleNamespace(text='{"category": "pipe_leak"}', function_call=fn_call)
    fake_response = SimpleNamespace(
        candidates=[SimpleNamespace(content=SimpleNamespace(parts=[part]), finish_reason="STOP")],
        usage_metadata=SimpleNamespace(prompt_token_count=42, candidates_token_count=18),
    )
    fake_client = SimpleNamespace(models=FakeModels(fake_response))
    cfg = ProviderKeyConfig(provider="gemini", model="gemini-3.5-flash-lite", api_key="AIza-test-9999")
    provider = GeminiProvider(cfg, client=fake_client)

    resp = provider.generate(
        messages=[{"role": "user", "content": "Pipe burst"}],
        system_prompt="Classify strictly.",
        tools=[
            {
                "type": "function",
                "function": {
                    "name": "classify_ticket",
                    "description": "Select category",
                    "parameters": {"type": "object", "properties": {"category": {"type": "string"}}},
                },
            }
        ],
        tool_choice="required",
        response_schema={"type": "object", "properties": {"category": {"type": "string"}}},
    )
    assert resp.tokens_in == 42
    assert resp.tokens_out == 18
    assert resp.tool_calls == ({"name": "classify_ticket", "arguments": {"category": "pipe_leak"}},)
    assert captured["config"].response_mime_type == "application/json"
    assert captured["config"].system_instruction == "Classify strictly."

    # 503 UNAVAILABLE high-demand JSON payload
    high_demand_payload = {
        "error": {
            "code": 503,
            "message": "This model is currently experiencing high demand. Spikes in demand are usually temporary.",
            "status": "UNAVAILABLE",
        }
    }
    err_client = SimpleNamespace(
        models=FakeModels(genai_errors.ServerError(503, high_demand_payload))
    )
    err_provider = GeminiProvider(cfg, client=err_client)
    with pytest.raises(ProviderCallError) as exc_info:
        err_provider.complete("sys", "user")
    assert exc_info.value.category == "unavailable_503"
    assert exc_info.value.status_code == 503
    assert exc_info.value.transient is True

    # 429 RESOURCE_EXHAUSTED
    rate_client = SimpleNamespace(
        models=FakeModels(
            genai_errors.ClientError(
                429, {"error": {"code": 429, "status": "RESOURCE_EXHAUSTED", "message": "Quota"}}
            )
        )
    )
    with pytest.raises(ProviderCallError) as rate_info:
        GeminiProvider(cfg, client=rate_client).complete("sys", "user")
    assert rate_info.value.category == "rate_limit_429"
    assert rate_info.value.status_code == 429


def test_groq_provider_maps_completion_tools_and_errors():
    captured: dict[str, Any] = {}

    class FakeCompletions:
        def __init__(self, outcome: Any) -> None:
            self.outcome = outcome

        def create(self, **kwargs: Any) -> Any:
            captured.update(kwargs)
            if isinstance(self.outcome, Exception):
                raise self.outcome
            return self.outcome

    tool_call = SimpleNamespace(
        id="call_1",
        function=SimpleNamespace(name="set_severity", arguments='{"severity": "Critical"}'),
    )
    fake_resp = SimpleNamespace(
        choices=[
            SimpleNamespace(
                message=SimpleNamespace(content="ok", tool_calls=[tool_call]),
                finish_reason="stop",
            )
        ],
        usage=SimpleNamespace(prompt_tokens=30, completion_tokens=12),
    )
    cfg = ProviderKeyConfig(provider="groq", model="llama-3.3-70b-versatile", api_key="gsk_test_8888")
    provider = GroqProvider(
        cfg, client=SimpleNamespace(chat=SimpleNamespace(completions=FakeCompletions(fake_resp)))
    )

    resp = provider.generate(
        messages=[{"role": "user", "content": "Exposed wire"}],
        system_prompt="Judge severity",
        response_schema={"type": "object"},
    )
    assert resp.text == "ok"
    assert resp.tokens_in == 30
    assert resp.tokens_out == 12
    assert resp.tool_calls[0]["name"] == "set_severity"
    assert captured["response_format"]["type"] == "json_schema"

    req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    resp_429 = httpx.Response(429, headers={"retry-after": "12"}, request=req)
    err_429 = groq.RateLimitError("rate limited", response=resp_429, body={"error": {"message": "429"}})
    err_provider = GroqProvider(
        cfg, client=SimpleNamespace(chat=SimpleNamespace(completions=FakeCompletions(err_429)))
    )
    with pytest.raises(ProviderCallError) as exc_info:
        err_provider.complete("sys", "user")
    assert exc_info.value.category == "rate_limit_429"
    assert exc_info.value.retry_after_seconds == 12.0


def test_openai_compat_provider_wraps_nim_client():
    class FakeNim:
        def complete(self, system: str, user: str) -> str:
            if user == "fail":
                raise LLMProviderError("boom", transient=True, status_code=503)
            return f"nim:{user}"

    cfg = ProviderKeyConfig(provider="openai_compat", model="mistral-large", api_key="nvapi-test-1234")
    provider = OpenAICompatibleProvider(cfg, nim_client=FakeNim())  # type: ignore[arg-type]
    assert provider.complete("sys", "hello") == "nim:hello"
    with pytest.raises(ProviderCallError) as exc_info:
        provider.complete("sys", "fail")
    assert exc_info.value.category == "unavailable_503"


# --------------------------------------------------------------------------- router & matrix
def test_router_rotates_across_503_429_401_and_cost_tiers():
    clock = FakeClock()
    call_log: list[str] = []

    class ScriptedProvider:
        def __init__(self, key_label: str, outcomes: list[Any]) -> None:
            self.key_label = key_label
            self.outcomes = list(outcomes)

        def complete(self, system: str, user: str) -> str:
            return self.generate(messages=[{"role": "user", "content": user}], system_prompt=system).text

        def generate(self, **kwargs: Any) -> ProviderResponse:
            call_log.append(self.key_label)
            item = self.outcomes.pop(0)
            if isinstance(item, Exception):
                raise item
            return item

    providers_map: dict[str, ScriptedProvider] = {
        "gem-key-1111": ScriptedProvider(
            "gemini-1",
            [
                ProviderCallError(
                    "high demand", provider="gemini", category="unavailable_503", transient=True, status_code=503
                )
            ],
        ),
        "gem-key-2222": ScriptedProvider(
            "gemini-2",
            [
                ProviderCallError(
                    "quota",
                    provider="gemini",
                    category="rate_limit_429",
                    transient=True,
                    status_code=429,
                    retry_after_seconds=20.0,
                )
            ],
        ),
        "gsk-key-3333": ScriptedProvider(
            "groq-1",
            [ProviderCallError("bad key", provider="groq", category="auth_error", transient=False, status_code=401)],
        ),
        "gsk-key-4444": ScriptedProvider(
            "groq-fallback",
            [
                ProviderResponse(
                    text='{"ok": true}',
                    provider="groq",
                    model="llama-3.3-70b-versatile",
                    tokens_in=55,
                    tokens_out=25,
                    tool_calls=({"name": "emit", "arguments": {}},),
                )
            ],
        ),
    }

    factory = ProviderFactory()
    for p in ("gemini", "groq"):
        factory.register(p, lambda cfg: providers_map[cfg.api_key])

    configs = [
        ProviderKeyConfig(provider="gemini", model="gemini-3.5-flash-lite", api_key="gem-key-1111", cost_tier="free"),
        ProviderKeyConfig(provider="gemini", model="gemini-3.5-flash-lite", api_key="gem-key-2222", cost_tier="free"),
        ProviderKeyConfig(provider="groq", model="llama-3.1-8b-instant", api_key="gsk-key-3333", cost_tier="free"),
        ProviderKeyConfig(
            provider="groq", model="llama-3.3-70b-versatile", api_key="gsk-key-4444", cost_tier="low"
        ),
    ]

    router = MultiKeyRouter(configs, factory=factory, max_attempts=1, now_fn=clock)
    resp = router.generate(messages=[{"role": "user", "content": "Check leak"}])

    assert resp.text == '{"ok": true}'
    assert call_log == ["gemini-1", "gemini-2", "groq-1", "groq-fallback"]

    matrix: KeyUsageMatrix = router.usage_matrix()
    assert matrix.total_keys == 4
    assert matrix.total_requests == 4
    assert matrix.total_succeeded == 1
    assert matrix.total_tokens_in == 55
    assert matrix.total_tokens_out == 25
    assert matrix.all_exhausted is False  # groq-fallback + gemini-1 remain healthy

    entries = {e.key_fingerprint: e for e in matrix.keys}
    assert entries["***1111"].unavailable_503_hits == 1
    assert entries["***2222"].rate_limit_hits == 1
    assert entries["***2222"].cooldown_remaining_seconds == 20.0
    assert entries["***3333"].auth_errors == 1
    assert entries["***3333"].circuit_state == "open"
    assert entries["***4444"].tool_calls_total == 1

    # Raw API keys must NEVER appear anywhere in KeyUsageMatrix serialization
    serialized = json.dumps(matrix.model_dump(mode="json"))
    for raw_key in ("gem-key-1111", "gem-key-2222", "gsk-key-3333", "gsk-key-4444"):
        assert raw_key not in serialized
        assert mask_api_key(raw_key) in serialized


def test_router_raises_exhausted_only_when_every_key_fails():
    clock = FakeClock()

    class Always503:
        def complete(self, system: str, user: str) -> str:
            raise ProviderCallError(
                "503", provider="gemini", category="unavailable_503", transient=True, status_code=503
            )

        def generate(self, **kwargs: Any) -> ProviderResponse:
            raise ProviderCallError(
                "503", provider="gemini", category="unavailable_503", transient=True, status_code=503
            )

    factory = ProviderFactory()
    factory.register("gemini", lambda _cfg: Always503())
    factory.register("groq", lambda _cfg: Always503())

    configs = [
        ProviderKeyConfig(provider="gemini", model="gemini-3.5-flash-lite", api_key="gem-aaaa-1111"),
        ProviderKeyConfig(provider="groq", model="llama-3.3-70b-versatile", api_key="gsk-bbbb-2222"),
    ]
    router = MultiKeyRouter(
        configs,
        factory=factory,
        failure_threshold=1,
        circuit_open_seconds=15.0,
        max_attempts=1,
        now_fn=clock,
    )

    with pytest.raises(AllProviderKeysExhaustedError) as exc_info:
        router.generate(messages=[{"role": "user", "content": "hi"}])

    assert exc_info.value.code == "LLM-002"
    assert exc_info.value.details["total_keys"] == 2
    assert "gem-aaaa-1111" not in json.dumps(exc_info.value.details)
    assert router.usage_matrix().all_exhausted is True


def test_parse_keys_json_and_configs_from_settings(monkeypatch: pytest.MonkeyPatch):
    raw_json = json.dumps(
        [
            {"provider": "gemini", "model": "gemini-3.5-flash-lite", "api_key": "gem-json-1111", "cost_tier": "free"},
            {"provider": "groq", "model": "llama-3.3-70b-versatile", "api_key": "gsk-json-2222", "cost_tier": "low"},
            {"provider": "gemini", "model": "gemini-3.5-flash-lite", "api_key": "changeme"},
        ]
    )
    parsed = parse_keys_json(raw_json)
    assert len(parsed) == 2
    assert parsed[0].provider == "gemini"
    assert parsed[1].cost_tier == "low"

    # Isolate from ambient provider keys: this test asserts the exact key set it configures.
    for var in (
        "LLM_API_KEY",
        "LLM_API_KEYS",
        "GEMINI_API_KEY",
        "GEMINI_API_KEYS",
        "GROQ_API_KEY",
        "GROQ_API_KEYS",
    ):
        monkeypatch.delenv(var, raising=False)

    monkeypatch.setenv("LLM_KEYS_JSON", raw_json)
    monkeypatch.setenv("GEMINI_API_KEYS", "gem-env-3333,changeme")
    monkeypatch.setenv("GROQ_API_KEY", "gsk-env-4444")

    settings = Settings(llm_api_key="nvapi-nim-5555", llm_api_keys="")
    configs = configs_from_settings(settings)
    fingerprints = [(c.provider, c.key_fingerprint) for c in configs]
    assert ("gemini", "***1111") in fingerprints
    assert ("groq", "***2222") in fingerprints
    assert ("gemini", "***3333") in fingerprints
    assert ("groq", "***4444") in fingerprints
    assert ("openai_compat", "***5555") in fingerprints

    gateway = LLMGateway.from_settings(settings)
    assert gateway.usage_matrix().total_keys == 5
