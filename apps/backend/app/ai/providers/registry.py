"""Open/Closed provider factory registry."""

from __future__ import annotations

from collections.abc import Callable

from app.ai.providers.base import LLMProvider, ProviderKeyConfig

ProviderBuilder = Callable[[ProviderKeyConfig], LLMProvider]


class ProviderFactory:
    """Registry mapping normalized provider names to constructor callables."""

    def __init__(self) -> None:
        self._builders: dict[str, ProviderBuilder] = {}

    def register(self, name: str, builder: ProviderBuilder) -> None:
        """Register or replace a provider builder under a normalized name."""
        normalized = name.strip().lower()
        if not normalized:
            raise ValueError("Provider name must be non-empty")
        self._builders[normalized] = builder

    def create(self, config: ProviderKeyConfig) -> LLMProvider:
        """Instantiate the registered provider for ``config.provider``."""
        key = config.provider.strip().lower()
        builder = self._builders.get(key)
        if builder is None:
            known = ", ".join(sorted(self._builders)) or "<none>"
            raise ValueError(f"Unsupported provider {config.provider!r}; registered: {known}")
        return builder(config)

    def registered(self) -> tuple[str, ...]:
        """Return registered provider names in sorted order."""
        return tuple(sorted(self._builders))

    def is_registered(self, name: str) -> bool:
        """Return True if ``name`` is registered."""
        return name.strip().lower() in self._builders


default_factory = ProviderFactory()

__all__ = ["ProviderBuilder", "ProviderFactory", "default_factory"]
