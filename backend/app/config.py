"""Settings, read from environment variables (Vercel project settings, or backend/.env locally).

Each setting below matches an environment variable with the same name in capitals, e.g. `s3_bucket` = `S3_BUCKET`.
"""

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # The web app's address (used for links back to it, e.g. after paying on Stripe).
    app_url: str = "http://localhost:4200"
    # Web origins allowed to call the API from a browser (the Angular app). The iPhone app is not a browser.
    cors_origins: list[str] = ["http://localhost:4200"]

    # Database (Supabase). Transaction pooler, port 6543.
    database_url: str | None = None
    # Session pooler (port 5432): used only to run migrations from your machine.
    database_url_migrations: str | None = None

    # Image storage (Supabase Storage through its S3 interface).
    s3_endpoint: str | None = None
    s3_region: str = "eu-west-2"
    s3_access_key_id: str | None = None
    s3_secret_access_key: str | None = None
    s3_bucket: str = "frames"

    # Signs login tokens. Long and random; changing it logs everyone out.
    jwt_secret: str | None = None

    # Claude. The free analysis uses the small, fast model; full analyses and the chat the stronger one.
    anthropic_api_key: str | None = None
    analysis_model_free: str = "claude-haiku-5-5"
    analysis_model_paid: str = "claude-sonnet-5-5"

    # Payments on the website: "mock" adds credits without paying (local testing), "stripe" uses Stripe Checkout.
    payments_provider: Literal["mock", "stripe"] = "mock"
    stripe_secret_key: str | None = None
    stripe_price_id: str | None = None
    stripe_webhook_secret: str | None = None
    # In-app purchases in the iPhone app: the Authorization value set on the RevenueCat webhook.
    revenuecat_webhook_auth: str | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()
