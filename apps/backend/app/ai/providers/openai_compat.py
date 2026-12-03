"""OpenAI-compatible provider adapter wrapping NvidiaNimClient."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import Any

from app.agents.complaint_agent.nim_client import LLMProviderError, NvidiaNimClient
from app.ai.providers.base import (
    ProviderCallError,
    ProviderKeyConfig,
    ProviderResponse,
    classify_http_failure,
)

DEFAULT_OPENAI_COMPAT_BASE_URL = "https://integrate.api.nvidia.com/v1"


class OpenAICompatibleProvider:
    """Adapter delegating OpenAI-compatible completions to ``NvidiaNimClient``."""

    def __init__(
        self,
        config: ProviderKeyConfig,
        *,
        nim_client: NvidiaNimClient | None = None,
    ) -> None:
        self._config = config
        self._nim = nim_client or NvidiaNimClient(
            api_key=config.api_key,
            model=config.model,
            base_url=config.base_url or DEFAULT_OPENAI_COMPAT_BASE_URL,
            timeout_seconds=config.timeout_seconds,
            max_tokens=config.max_tokens,
        )

    def complete(self, system: str, user: str) -> str:
        try:
            return self._nim.complete(system, user)
        except LLMProviderError as exc:
            raise classify_http_failure(
                self._config.provider,
                status_code=exc.status_code,
                retry_after_seconds=exc.retry_after_seconds,
                is_timeout=exc.transient and exc.status_code is None,
                exc_type_name=type(exc).__name__,
            ) from None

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
        del tools, tool_choice, response_schema, temperature, max_tokens
        system_parts: list[str] = []
        effective_system = (
            system_prompt if system_prompt is not None else self._config.system_prompt
        )
        if effective_system:
            system_parts.append(effective_system)
        user_parts: list[str] = []
        for msg in messages:
            role = str(msg.get("role") or "user").strip().lower()
            content = str(msg.get("content") or "")
            if role == "system":
                if content:
                    system_parts.append(content)
            elif content:
                user_parts.append(content)

        try:
            text = self.complete("\n".join(system_parts), "\n".join(user_parts))
        except ProviderCallError:
            raise
        return ProviderResponse(
            text=text,
            provider=self._config.provider,
            model=self._config.model,
            tokens_in=0,
            tokens_out=0,
            tool_calls=(),
            raw_finish_reason=None,
        )


__all__ = ["DEFAULT_OPENAI_COMPAT_BASE_URL", "OpenAICompatibleProvider"]
