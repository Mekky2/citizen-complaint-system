"""Unit tests for the consolidated Env SSOT (app.config / app.core.config)."""

import pytest
from pydantic import ValidationError

from app.config import Env, Settings, get_settings
from app.core.config import Settings as CoreSettings
from app.core.config import get_settings as core_get_settings


@pytest.fixture(autouse=True)
def _clear_ssot_env(monkeypatch: pytest.MonkeyPatch) -> None:
    """Ensure host or CI env vars do not mask Settings(_env_file=None) default tests."""
    for var in (
        "CCS_ENV",
        "JWT_SECRET_KEY",
        "AI_SERVICE_SHARED_SECRET",
        "DATABASE_URL",
        "SUPABASE_URL",
        "SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_SECRET_KEY",
    ):
        monkeypatch.delenv(var, raising=False)


def _non_dev_valid_kwargs(**overrides: str) -> dict[str, str]:
    base = {
        "ccs_env": "production",
        "jwt_secret_key": "super-secret-non-placeholder-key",
        "supabase_publishable_key": "sb_publishable_live_key_token",
        "supabase_secret_key": "sb_secret_live_key_token",
        "database_url": "postgresql+psycopg://postgres:pw@db.example.internal:5432/postgres",
        "supabase_url": "https://sb.example.internal",
    }
    base.update(overrides)
    return base


def test_core_config_reexports_ssot() -> None:
    assert CoreSettings is Settings
    assert CoreSettings is Env
    assert core_get_settings is get_settings


def test_supabase_local_and_cors_defaults() -> None:
    s = Settings(_env_file=None)
    assert s.ccs_env == "dev"
    assert s.supabase_url == "http://127.0.0.1:54321"
    assert s.supabase_publishable_key == ""
    assert s.supabase_secret_key == ""
    assert "http://localhost:3000" in s.cors_origin_list
    assert "http://127.0.0.1:3000" in s.cors_origin_list
    assert "http://localhost:3001" in s.cors_origin_list
    assert "http://127.0.0.1:3001" in s.cors_origin_list
    assert s.database_url.startswith("postgresql+psycopg://")


@pytest.mark.parametrize(
    ("raw_mode", "expected_mode"),
    [
        ("dev", "dev"),
        ("development", "dev"),
        ("LOCAL", "dev"),
        ("", "dev"),
        ("test", "test"),
        ("testing", "test"),
        ("staging", "staging"),
        (" Stage ", "staging"),
        ("prod", "production"),
        ("PRODUCTION", "production"),
    ],
)
def test_ccs_env_alias_normalization(raw_mode: str, expected_mode: str) -> None:
    kwargs = (
        _non_dev_valid_kwargs(ccs_env=raw_mode)
        if expected_mode in ("staging", "production")
        else {"ccs_env": raw_mode}
    )
    s = Settings(_env_file=None, **kwargs)
    assert s.ccs_env == expected_mode


def test_ccs_env_rejects_unknown_mode() -> None:
    with pytest.raises(ValidationError, match="Invalid ccs_env"):
        Settings(_env_file=None, ccs_env="qa")  # type: ignore[arg-type]


def test_ccs_env_reads_from_environment_variable(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CCS_ENV", "prod")
    monkeypatch.setenv("JWT_SECRET_KEY", "prod-secret-value")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_prod_token")
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "sb_secret_prod_token")
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://user:pw@db.prod.internal:5432/ccs")
    monkeypatch.setenv("SUPABASE_URL", "https://sb.prod.internal")
    s = Settings(_env_file=None)
    assert s.ccs_env == "production"


@pytest.mark.parametrize("mode", ["dev", "test"])
def test_dev_and_test_allow_local_defaults(mode: str) -> None:
    s = Settings(_env_file=None, ccs_env=mode)  # type: ignore[arg-type]
    assert s.ccs_env == mode
    assert s.jwt_secret_key == "change-me"


@pytest.mark.parametrize("mode", ["staging", "production"])
@pytest.mark.parametrize(
    ("field", "bad_value", "expected_error"),
    [
        ("jwt_secret_key", "change-me", "jwt_secret_key"),
        ("jwt_secret_key", "   ", "jwt_secret_key"),
        ("supabase_publishable_key", "", "supabase_publishable_key"),
        ("supabase_secret_key", "", "supabase_secret_key"),
        (
            "database_url",
            "postgresql+psycopg://postgres:postgres@127.0.0.1:54322/postgres",
            "database_url",
        ),
        (
            "database_url",
            "postgresql+psycopg://postgres:postgres@localhost:54322/postgres",
            "database_url",
        ),
        ("supabase_url", "http://127.0.0.1:54321", "supabase_url"),
        ("supabase_url", "http://localhost:54321", "supabase_url"),
    ],
)
def test_staging_and_production_reject_weak_or_loopback_config(
    mode: str,
    field: str,
    bad_value: str,
    expected_error: str,
) -> None:
    kwargs = _non_dev_valid_kwargs(ccs_env=mode, **{field: bad_value})
    with pytest.raises(ValidationError, match=expected_error):
        Settings(_env_file=None, **kwargs)


@pytest.mark.parametrize("mode", ["staging", "production"])
def test_staging_and_production_accept_valid_config(mode: str) -> None:
    s = Settings(_env_file=None, **_non_dev_valid_kwargs(ccs_env=mode))
    assert s.ccs_env == mode


# --- NVIDIA NIM key fallback -------------------------------------------------------------
def test_nvidia_api_key_reads_the_standard_environment_variable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("NVIDIA_API_KEY", "nvapi-env-fallback")
    s = Settings(_env_file=None)
    assert s.nvidia_api_key == "nvapi-env-fallback"


def test_effective_llm_api_key_prefers_llm_key_over_nvidia() -> None:
    s = Settings(_env_file=None, llm_api_key="llm-key", nvidia_api_key="nvidia-key")
    assert s.effective_llm_api_key == "llm-key"


@pytest.mark.parametrize(
    "placeholder", ["", "changeme", "  ChangeMe  ", "your-nvidia-nim-api-key"]
)
def test_effective_llm_api_key_falls_back_to_nvidia_for_placeholder_llm_key(
    placeholder: str,
) -> None:
    s = Settings(_env_file=None, llm_api_key=placeholder, nvidia_api_key="nvidia-key")
    assert s.effective_llm_api_key == "nvidia-key"


def test_effective_llm_api_key_falls_back_to_nvidia_for_empty_llm_key() -> None:
    s = Settings(_env_file=None, llm_api_key="", nvidia_api_key="nvidia-key")
    assert s.effective_llm_api_key == "nvidia-key"


@pytest.mark.parametrize(
    ("llm_key", "nvidia_key"),
    [
        ("", ""),
        ("", "changeme"),
        ("changeme", ""),
        ("changeme", "your-nvidia-nim-api-key"),
        ("   ", "  ChangeMe  "),
    ],
)
def test_effective_llm_api_key_is_empty_when_both_keys_are_placeholders(
    llm_key: str, nvidia_key: str
) -> None:
    s = Settings(_env_file=None, llm_api_key=llm_key, nvidia_api_key=nvidia_key)
    assert s.effective_llm_api_key == ""
