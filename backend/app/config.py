"""Application configuration loaded from environment variables.

Credentials are never hardcoded. In local development values come from a
`.env` file; in production they are injected by the hosting platform.
"""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Full SQLAlchemy database URL. Render/Railway provide this as DATABASE_URL.
    # Falls back to a local sqlite file so the app can boot with zero config.
    database_url: str = "sqlite:///./local.db"

    # Comma-separated list of origins allowed by CORS (the frontend URL).
    cors_origins: str = "*"

    # Threshold at or below which a product is flagged "low stock".
    low_stock_threshold: int = 10

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        if self.cors_origins.strip() == "*":
            return ["*"]
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
