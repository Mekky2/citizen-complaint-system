"""AI provider abstractions and default OCP registry registrations."""

from app.ai.providers.base import (
    LLMProvider,
    ProviderCallError,
    ProviderErrorCategory,
    ProviderKeyConfig,
    ProviderResponse,
    classify_http_failure,
    mask_api_key,
)
from app.ai.providers.gemini import GeminiProvider
from app.ai.providers.groq import GroqProvider
from app.ai.providers.openai_compat import OpenAICompatibleProvider
from app.ai.providers.registry import ProviderBuilder, ProviderFactory, default_factory


def register_builtin_providers(factory: ProviderFactory = default_factory) -> ProviderFactory:
    """Register built-in providers (gemini, groq, openai_compat) into ``factory``."""
    factory.register("gemini", lambda cfg: GeminiProvider(cfg))
    factory.register("groq", lambda cfg: GroqProvider(cfg))
    factory.register("openai_compat", lambda cfg: OpenAICompatibleProvider(cfg))
    return factory


register_builtin_providers(default_factory)

__all__ = [
    "GeminiProvider",
    "GroqProvider",
    "LLMProvider",
    "OpenAICompatibleProvider",
    "ProviderBuilder",
    "ProviderCallError",
    "ProviderErrorCategory",
    "ProviderFactory",
    "ProviderKeyConfig",
    "ProviderResponse",
    "classify_http_failure",
    "default_factory",
    "mask_api_key",
    "register_builtin_providers",
]
