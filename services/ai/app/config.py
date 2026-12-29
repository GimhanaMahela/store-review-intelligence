"""Settings read from the environment. Secrets are never logged."""

from __future__ import annotations

import os
from dataclasses import dataclass, field


def _int(name: str, default: int) -> int:
    return int(os.environ.get(name, default))


@dataclass(frozen=True)
class Settings:
    database_url: str = field(default_factory=lambda: os.environ.get("DATABASE_URL", ""))
    # 32-byte key, base64. Shared with the web app (apps/web/src/lib/crypto.ts).
    encryption_key: str = field(default_factory=lambda: os.environ.get("ENCRYPTION_KEY", ""))
    # Secret used to hash reviewer emails one way.
    hash_secret: str = field(default_factory=lambda: os.environ.get("HASH_SECRET", ""))
    # Bearer token the web app and cron use to call this service.
    internal_token: str = field(default_factory=lambda: os.environ.get("INTERNAL_TOKEN", ""))

    groq_api_key: str = field(default_factory=lambda: os.environ.get("GROQ_API_KEY", ""))
    groq_model: str = field(default_factory=lambda: os.environ.get("GROQ_MODEL", "openai/gpt-oss-120b"))

    # Free-tier limits, with a safety margin. Check the Groq dashboard before changing.
    daily_request_limit: int = field(default_factory=lambda: _int("LLM_DAILY_REQUESTS", 95))
    daily_token_limit: int = field(default_factory=lambda: _int("LLM_DAILY_TOKENS", 190_000))
    minute_token_limit: int = field(default_factory=lambda: _int("LLM_MINUTE_TOKENS", 7_500))

    batch_size: int = field(default_factory=lambda: _int("CLASSIFY_BATCH_SIZE", 20))
    # Seconds a single /jobs/run call may work before yielding (Vercel caps at 300).
    run_budget_seconds: int = field(default_factory=lambda: _int("RUN_BUDGET_SECONDS", 240))
    # Allow http:// and private hosts. Only for local tests against a fake store.
    allow_insecure_stores: bool = field(
        default_factory=lambda: os.environ.get("ALLOW_INSECURE_STORES", "") == "1"
    )


def get_settings() -> Settings:
    return Settings()
