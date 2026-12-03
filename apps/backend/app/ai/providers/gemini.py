"""Google Gemini provider adapter backed by ``google-genai``."""

from __future__ import annotations

import logging
from collections.abc import Mapping, Sequence
from typing import Any

import httpx
from google import genai
from google.genai import errors as genai_errors
from google.genai import types as genai_types

from app.ai.providers.base import (
    ProviderCallError,
    ProviderKeyConfig,
    ProviderResponse,
    classify_http_failure,
    extract_retry_after,
)

logger = logging.getLogger(__name__)


def _to_function_declaration(tool: Mapping[str, Any]) -> genai_types.FunctionDeclaration:
    fn = tool.get("function") if isinstance(tool.get("function"), Mapping) else tool
    name = str(fn.get("name") or "")
    description = str(fn.get("description") or "") or None
    parameters = fn.get("parameters")
    return genai_types.FunctionDeclaration(
        name=name,
        description=description,
        parameters_json_schema=dict(parameters) if isinstance(parameters, Mapping) else None,
    )


def _to_tool_config(tool_choice: str | Mapping[str, Any] | None) -> genai_types.ToolConfig | None:
    if tool_choice is None:
        return None
    if isinstance(tool_choice, str):
        mapping = {
            "auto": genai_types.FunctionCallingConfigMode.AUTO,
            "none": genai_types.FunctionCallingConfigMode.NONE,
            "required": genai_types.FunctionCallingConfigMode.ANY,
            "any": genai_types.FunctionCallingConfigMode.ANY,
        }
        mode = mapping.get(tool_choice.strip().lower(), genai_types.FunctionCallingConfigMode.AUTO)
        return genai_types.ToolConfig(
            function_calling_config=genai_types.FunctionCallingConfig(mode=mode)
        )
    fn_block = tool_choice.get("function")
    fn_name = fn_block.get("name") if isinstance(fn_block, Mapping) else tool_choice.get("name")
    allowed = [str(fn_name)] if fn_name else None
    return genai_types.ToolConfig(
        function_calling_config=genai_types.FunctionCallingConfig(
            mode=genai_types.FunctionCallingConfigMode.ANY,
            allowed_function_names=allowed,
        )
    )


def _build_contents(
    messages: Sequence[Mapping[str, Any]],
    explicit_system: str | None,
) -> tuple[str | None, list[genai_types.Content]]:
    system_parts: list[str] = [explicit_system] if explicit_system else []
    contents: list[genai_types.Content] = []
    for msg in messages:
        role = str(msg.get("role") or "user").strip().lower()
        text = str(msg.get("content") or "")
        if role == "system":
            if text:
                system_parts.append(text)
            continue
        genai_role = "model" if role == "assistant" else "user"
        contents.append(
            genai_types.Content(
                role=genai_role,
                parts=[genai_types.Part.from_text(text=text)],
            )
        )
    combined_system = "\n".join(part for part in system_parts if part) or None
    return combined_system, contents


def _extract_response_parts(
    response: Any,
) -> tuple[str, tuple[dict[str, Any], ...], str | None]:
    candidates = getattr(response, "candidates", None) or []
    if not candidates:
        raw_text = getattr(response, "text", None)
        return (raw_text if isinstance(raw_text, str) else ""), (), None

    first = candidates[0]
    finish_reason = getattr(first, "finish_reason", None)
    finish_str = str(finish_reason) if finish_reason is not None else None
    content = getattr(first, "content", None)
    parts = getattr(content, "parts", None) or []

    texts: list[str] = []
    tool_calls: list[dict[str, Any]] = []
    for part in parts:
        part_text = getattr(part, "text", None)
        if isinstance(part_text, str) and part_text:
            texts.append(part_text)
        fn_call = getattr(part, "function_call", None)
        if fn_call is not None:
            tool_calls.append(
                {
                    "name": getattr(fn_call, "name", None),
                    "arguments": dict(getattr(fn_call, "args", None) or {}),
                }
            )
    return "".join(texts), tuple(tool_calls), finish_str


class GeminiProvider:
    """Adapter for ``google.genai.Client`` supporting completions, tools, and JSON schemas."""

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
        timeout_ms = max(1000, int(config.timeout_seconds * 1000))
        http_options = genai_types.HttpOptions(
            timeout=timeout_ms,
            base_url=config.base_url or None,
            retry_options=genai_types.HttpRetryOptions(attempts=1),
        )
        self._client = genai.Client(api_key=config.api_key, http_options=http_options)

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
        system_instruction, contents = _build_contents(
            messages, system_prompt if system_prompt is not None else self._config.system_prompt
        )
        genai_tools = (
            [genai_types.Tool(function_declarations=[_to_function_declaration(t) for t in tools])]
            if tools
            else None
        )
        config_kwargs: dict[str, Any] = {
            "system_instruction": system_instruction,
            "temperature": self._config.temperature if temperature is None else temperature,
            "max_output_tokens": self._config.max_tokens if max_tokens is None else max_tokens,
        }
        if genai_tools is not None:
            config_kwargs["tools"] = genai_tools
        tool_cfg = _to_tool_config(tool_choice)
        if tool_cfg is not None:
            config_kwargs["tool_config"] = tool_cfg
        if response_schema is not None:
            config_kwargs["response_mime_type"] = "application/json"
            config_kwargs["response_json_schema"] = dict(response_schema)

        gen_config = genai_types.GenerateContentConfig(**config_kwargs)
        try:
            response = self._client.models.generate_content(
                model=self._config.model,
                contents=contents,
                config=gen_config,
            )
        except genai_errors.APIError as exc:
            raise self._classify_api_error(exc) from None
        except (httpx.TimeoutException, TimeoutError) as exc:
            raise classify_http_failure(
                self._config.provider,
                is_timeout=True,
                exc_type_name=type(exc).__name__,
            ) from None
        except (httpx.ConnectError, ConnectionError) as exc:
            raise classify_http_failure(
                self._config.provider,
                is_connection_error=True,
                exc_type_name=type(exc).__name__,
            ) from None
        except ProviderCallError:
            raise
        except Exception as exc:  # noqa: BLE001
            raise classify_http_failure(
                self._config.provider,
                exc_type_name=type(exc).__name__,
            ) from None

        text, tool_calls, finish_reason = _extract_response_parts(response)
        usage = getattr(response, "usage_metadata", None)
        tokens_in = int(getattr(usage, "prompt_token_count", 0) or 0)
        tokens_out = int(getattr(usage, "candidates_token_count", 0) or 0)
        return ProviderResponse(
            text=text,
            provider=self._config.provider,
            model=self._config.model,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            tool_calls=tool_calls,
            raw_finish_reason=finish_reason,
        )

    def _classify_api_error(self, exc: genai_errors.APIError) -> ProviderCallError:
        headers = getattr(getattr(exc, "response", None), "headers", None)
        retry_after = extract_retry_after(headers)
        err = classify_http_failure(
            self._config.provider,
            status_code=getattr(exc, "code", None),
            error_status=getattr(exc, "status", None),
            response_json=getattr(exc, "details", None),
            retry_after_seconds=retry_after,
            exc_type_name=type(exc).__name__,
        )
        logger.warning(
            "gemini error key=%s status=%s category=%s",
            self._config.key_fingerprint,
            err.status_code,
            err.category,
        )
        return err


__all__ = ["GeminiProvider"]
