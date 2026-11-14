"""Settings, read from environment variables (Vercel project settings, or backend/.env locally)."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_url: str = "http://localhost:4200"
    # Web origins allowed to call the API from a browser (the Angular app). The iPhone app is not a browser.
    cors_origins: list[str] = ["http://localhost:4200"]

    # Filled in as the parts are built (see .env.example).
    database_url: str | None = None
    # Session pooler (port 5432): used only to run migrations from your machine.
    database_url_migrations: str | None = None
    anthropic_api_key: str | None = None
    # Signs login tokens. Long and random; changing it logs everyone out.
    jwt_secret: str | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()
