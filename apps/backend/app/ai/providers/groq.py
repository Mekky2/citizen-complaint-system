"""Groq provider adapter backed by ``groq.Groq``."""

from __future__ import annotations

import json
import logging
from collections.abc import Mapping, Sequence
from typing import Any

import groq

from app.ai.providers.base import (
    ProviderCallError,
    ProviderKeyConfig,
    ProviderResponse,
    classify_http_failure,
    extract_retry_after,
)

logger = logging.getLogger(__name__)


def _normalize_messages(
    messages: Sequence[Mapping[str, Any]],
    system_prompt: str | None,
) -> list[dict[str, Any]]:
    formatted: list[dict[str, Any]] = []
    if system_prompt:
        formatted.append({"role": "system", "content": system_prompt})
    for msg in messages:
        formatted.append({"role": str(msg.get("role") or "user"), "content": msg.get("content", "")})
    return formatted


def _extract_groq_tool_calls(message: Any) -> tuple[dict[str, Any], ...]:
    raw_calls = getattr(message, "tool_calls", None) or []
    calls: list[dict[str, Any]] = []
    for call in raw_calls:
        fn = getattr(call, "function", None)
        raw_args = getattr(fn, "arguments", None) if fn is not None else None
        parsed_args: Any = raw_args
        if isinstance(raw_args, str):
            try:
                parsed_args = json.loads(raw_args)
            except ValueError:
                parsed_args = {"raw": raw_args}
        calls.append(
            {
                "id": getattr(call, "id", None),
                "name": getattr(fn, "name", None) if fn is not None else None,
                "arguments": parsed_args if isinstance(parsed_args, dict) else {},
            }
        )
    return tuple(calls)


class GroqProvider:
    """Adapter for ``groq.Groq`` supporting completions, tools, and strict JSON schemas."""

    def __init__(
        self,
        config: ProviderKeyConfig,
        *,
        client: Any | None = None,
    ) -> None:
        self._config = config
        if client is not None:
            self._client = client
            return
        kwargs: dict[str, Any] = {
            "api_key": config.api_key,
            "timeout": config.timeout_seconds,
            "max_retries": 0,
        }
        if config.base_url:
            kwargs["base_url"] = config.base_url
        self._client = groq.Groq(**kwargs)

    def complete(self, system: str, user: str) -> str:
        result = self.generate(
            messages=[{"role": "user", "content": user}],
            system_prompt=system,
        )
        return result.text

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
        effective_system = (
            system_prompt if system_prompt is not None else self._config.system_prompt
        )
        payload: dict[str, Any] = {
            "model": self._config.model,
            "messages": _normalize_messages(messages, effective_system),
            "temperature": self._config.temperature if temperature is None else temperature,
            "max_tokens": self._config.max_tokens if max_tokens is None else max_tokens,
        }
        if tools:
            payload["tools"] = [dict(t) for t in tools]
        if tool_choice is not None:
            payload["tool_choice"] = (
                dict(tool_choice) if isinstance(tool_choice, Mapping) else tool_choice
            )
        if response_schema is not None:
            payload["response_format"] = {
                "type": "json_schema",
                "json_schema": {
                    "name": "structured_response",
                    "strict": True,
                    "schema": dict(response_schema),
                },
            }

        try:
            response = self._client.chat.completions.create(**payload)
        except groq.APITimeoutError as exc:
            raise classify_http_failure(
                self._config.provider,
                is_timeout=True,
                exc_type_name=type(exc).__name__,
            ) from None
        except groq.APIConnectionError as exc:
            raise classify_http_failure(
                self._config.provider,
                is_connection_error=True,
                exc_type_name=type(exc).__name__,
            ) from None
        except groq.APIStatusError as exc:
            headers = getattr(getattr(exc, "response", None), "headers", None)
            err = classify_http_failure(
                self._config.provider,
                status_code=getattr(exc, "status_code", None),
                response_json=getattr(exc, "body", None),
                retry_after_seconds=extract_retry_after(headers),
                exc_type_name=type(exc).__name__,
            )
            logger.warning(
                "groq error key=%s status=%s category=%s",
                self._config.key_fingerprint,
                err.status_code,
                err.category,
            )
            raise err from None
        except ProviderCallError:
            raise
        except Exception as exc:  # noqa: BLE001
            raise classify_http_failure(
                self._config.provider,
                exc_type_name=type(exc).__name__,
            ) from None

        choices = getattr(response, "choices", None) or []
        first = choices[0] if choices else None
        msg = getattr(first, "message", None)
        content = getattr(msg, "content", None)
        text = content if isinstance(content, str) else ""
        tool_calls = _extract_groq_tool_calls(msg) if msg is not None else ()
        usage = getattr(response, "usage", None)
        tokens_in = int(getattr(usage, "prompt_tokens", 0) or 0)
        tokens_out = int(getattr(usage, "completion_tokens", 0) or 0)
        return ProviderResponse(
            text=text,
            provider=self._config.provider,
            model=self._config.model,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            tool_calls=tool_calls,
            raw_finish_reason=getattr(first, "finish_reason", None),
        )


__all__ = ["GroqProvider"]
