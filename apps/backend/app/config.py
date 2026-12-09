"""
Centralized application settings (Env SSOT), loaded from environment variables / .env.

Everything the app needs to know that varies by environment lives here and
nowhere else — no module reaches into os.environ directly.
"""

from functools import lru_cache
from urllib.parse import urlparse

from pydantic import field_validator, model_validator
from pydantic_settings import (
    BaseSettings,
    PydanticBaseSettingsSource,
    SettingsConfigDict,
)

from app.domain.types import CcsEnvMode, SeedMode

_CCS_ENV_ALIASES: dict[str, CcsEnvMode] = {
    "dev": "dev",
    "development": "dev",
    "local": "dev",
    "test": "test",
    "testing": "test",
    "staging": "staging",
    "stage": "staging",
    "prod": "production",
    "production": "production",
}

_LOOPBACK_HOSTS = frozenset({"localhost", "127.0.0.1", "::1"})

# Values that mean "no key configured" for LLM key resolution (matched after
# trimming and lower-casing, so "  ChangeMe  " counts as a placeholder too).
_PLACEHOLDER_KEYS = frozenset({"", "changeme", "your-nvidia-nim-api-key"})


def _is_loopback_url(url: str) -> bool:
    stripped = url.strip()
    parsed = urlparse(stripped)
    host = (parsed.hostname or "").lower()
    if host in _LOOPBACK_HOSTS:
        return True
    lowered = stripped.lower()
    return (
        "://localhost" in lowered
        or "://127.0.0.1" in lowered
        or "@localhost" in lowered
        or "@127.0.0.1" in lowered
    )

DEFAULT_LOCAL_DATABASE_URL = "postgresql+psycopg://postgres:postgres@127.0.0.1:54322/postgres"
DEFAULT_CORS_ORIGINS = (
    "http://localhost:3000,http://127.0.0.1:3000,"
    "http://localhost:3001,http://127.0.0.1:3001"
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    # --- Database & Supabase Local -----------------------------------------
    database_url: str = DEFAULT_LOCAL_DATABASE_URL
    supabase_url: str = "http://127.0.0.1:54321"
    supabase_publishable_key: str = ""
    supabase_secret_key: str = ""
    supabase_jwt_secret: str = ""

    # --- JWT ----------------------------------------------------------------
    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    refresh_token_expire_minutes: int = 10080

    # --- AI service integration --------------------------------------------
    ai_service_url: str = "http://localhost:9000"
    ai_service_timeout_seconds: int = 30
    ai_service_shared_secret: str = "change-me-too"

    # --- App & CORS ---------------------------------------------------------
    ccs_env: CcsEnvMode = "dev"
    ccs_app_name: str = "Citizen Complaint System"
    ccs_org_name: str = "EG Civic Operations"
    ccs_support_email: str = "support@civic.local"
    ccs_seed_mode: SeedMode = "demo"
    environment: str = "development"
    app_env: str = "dev"
    cors_origins: str = DEFAULT_CORS_ORIGINS

    @property
    def cors_origin_list(self) -> list[str]:
        raw = self.cors_origins or DEFAULT_CORS_ORIGINS
        return [origin.strip() for origin in raw.split(",") if origin.strip()]

    # --- File storage -------------------------------------------------------
    storage_backend: str = "local"
    storage_local_path: str = "./data/uploads"

    # --- LLM provider & gateway --------------------------------------------
    llm_provider: str = "nvidia_nim"
    llm_model: str = "mistralai/mistral-large-4-1t-a52b"
    llm_base_url: str = "https://integrate.api.nvidia.com/v1"
    llm_api_key: str = ""
    nvidia_api_key: str = ""
    llm_timeout_seconds: int = 120
    gemini_api_key: str = ""
    gemini_api_keys: str = ""
    gemini_model: str = ""
    groq_api_key: str = ""
    groq_api_keys: str = ""
    groq_model: str = ""
    llm_keys_json: str = ""

    # --- RAG embeddings & retrieval ----------------------------------------
    embedding_provider: str = "hashing"
    embedding_model: str = "nvidia/nv-embed-v1"
    embedding_base_url: str = "https://integrate.api.nvidia.com/v1"
    embedding_api_key: str = ""
    embedding_dimension: int = 1024
    embedding_timeout_seconds: int = 30

    rag_top_k: int = 5
    rag_similarity_threshold: float = 0.55

    # --- Complaint conversation & duplicate detection ----------------------
    complaint_max_turns: int = 6
    complaint_min_confidence: float = 0.55
    knowledge_dir: str = "data/knowledge"
    duplicate_similarity_threshold: float = 0.45

    # --- Tool-call limiting -------------------------------------------------
    tool_call_limit_per_ticket: int = 8
    tool_call_limit_per_tool: int = 3
    tool_timeout_seconds: int = 15
    ticket_timeout_seconds: int = 60
    tool_retry_max: int = 2

    # --- LLM gateway resilience --------------------------------------------
    llm_api_keys: str = ""
    llm_secondary_name: str = "secondary"
    llm_secondary_model: str = ""
    llm_secondary_base_url: str = ""
    llm_secondary_api_keys: str = ""
    llm_secondary_timeout_seconds: float = 60.0

    llm_max_tokens: int = 1024
    llm_max_input_tokens: int = 6000
    llm_max_call_seconds: float = 30.0
    llm_max_attempts: int = 3
    llm_backoff_base_seconds: float = 0.25
    llm_backoff_max_seconds: float = 3.0
    llm_retry_after_default_seconds: float = 5.0

    llm_circuit_failure_threshold: int = 3
    llm_circuit_open_seconds: float = 30.0
    llm_auth_cooldown_seconds: float = 300.0
    llm_offline_fallback: bool = True

    llm_global_daily_token_budget: int = 2_000_000
    llm_user_daily_token_budget: int = 50_000
    llm_global_daily_request_budget: int = 20_000
    llm_user_daily_request_budget: int = 500

    llm_max_concurrent_calls: int = 8
    llm_queue_timeout_seconds: float = 5.0

    # --- Answer cache / sessions / API load --------------------------------
    rag_cache_ttl_seconds: int = 300
    rag_cache_max_entries: int = 500

    session_ttl_seconds: int = 1800
    session_max_entries: int = 5000
    session_max_history_messages: int = 40

    api_max_concurrent_requests: int = 32
    api_queue_timeout_seconds: float = 10.0
    rate_limit_per_minute: int = 60
    rate_limit_burst: int = 20

    # --- Citizen uploads ----------------------------------------------------
    upload_max_files: int = 5
    upload_max_mb: int = 5
    upload_allowed_types: str = "image/jpeg,image/png"

    @field_validator("ccs_env", mode="before")
    @classmethod
    def _normalize_ccs_env(cls, value: object) -> str:
        if value is None:
            return "dev"
        if isinstance(value, str):
            normalized = value.strip().lower()
            if not normalized:
                return "dev"
            if normalized in _CCS_ENV_ALIASES:
                return _CCS_ENV_ALIASES[normalized]
        raise ValueError(
            f"Invalid ccs_env {value!r}; expected one of 'dev', 'test', 'staging', 'production'."
        )

    @model_validator(mode="after")
    def _enforce_non_dev_security(self) -> "Settings":
        if self.ccs_env not in ("staging", "production"):
            return self

        errors: list[str] = []
        if self.jwt_secret_key.strip() in ("", "change-me"):
            errors.append("jwt_secret_key must not use placeholder 'change-me' or be empty")
        if not self.supabase_publishable_key.strip():
            errors.append("supabase_publishable_key must be set")
        if not self.supabase_secret_key.strip():
            errors.append("supabase_secret_key must be set")
        if _is_loopback_url(self.database_url):
            errors.append("database_url must not point to localhost or 127.0.0.1")
        if _is_loopback_url(self.supabase_url):
            errors.append("supabase_url must not point to localhost or 127.0.0.1")

        if errors:
            raise ValueError(
                f"Invalid configuration for ccs_env={self.ccs_env!r}: " + "; ".join(errors)
            )
        return self

    @property
    def effective_llm_api_key(self) -> str:
        """`LLM_API_KEY` when it holds a real key, else the `NVIDIA_API_KEY` fallback.

        Empty strings and the documented placeholders count as "not configured"
        (trimmed, case-insensitive). Returns `""` when neither key is usable so
        callers can raise their own config error without echoing either value.
        """
        for candidate in (self.llm_api_key, self.nvidia_api_key):
            if candidate.strip().lower() not in _PLACEHOLDER_KEYS:
                return candidate.strip()
        return ""

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: type[BaseSettings],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> tuple[PydanticBaseSettingsSource, ...]:
        if getattr(init_settings, "init_kwargs", None):
            return (init_settings, env_settings, file_secret_settings)
        return (init_settings, env_settings, dotenv_settings, file_secret_settings)


Env = Settings


@lru_cache
def get_settings() -> Settings:
    """Settings are read once and cached — call get_settings() anywhere that needs them."""
    return Settings()
