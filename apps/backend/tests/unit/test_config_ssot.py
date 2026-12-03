"""Unit tests for the consolidated Env SSOT (app.config / app.core.config)."""

from app.config import Env, Settings, get_settings
from app.core.config import Settings as CoreSettings
from app.core.config import get_settings as core_get_settings


def test_core_config_reexports_ssot() -> None:
    assert CoreSettings is Settings
    assert CoreSettings is Env
    assert core_get_settings is get_settings


def test_supabase_local_and_cors_defaults() -> None:
    s = Settings(_env_file=None)
    assert s.supabase_url == "http://127.0.0.1:54321"
    assert s.supabase_publishable_key == ""
    assert s.supabase_secret_key == ""
    assert "http://localhost:3000" in s.cors_origin_list
    assert "http://127.0.0.1:3000" in s.cors_origin_list
    assert "http://localhost:3001" in s.cors_origin_list
    assert "http://127.0.0.1:3001" in s.cors_origin_list
    assert s.database_url.startswith("postgresql+psycopg://")
