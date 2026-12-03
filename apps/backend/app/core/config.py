"""Compatibility re-export for the consolidated Env SSOT in ``app.config``."""

from app.config import Env, Settings, get_settings

__all__ = ["Env", "Settings", "get_settings"]
