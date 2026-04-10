from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = Field(default="telemetry-aio-ingest", alias="TELEMETRY_APP_NAME")
    environment: str = Field(default="development", alias="TELEMETRY_ENVIRONMENT")
    database_url: str = Field(default="sqlite:///./telemetry.db", alias="DATABASE_URL")
    cors_origins: str = Field(default="http://localhost:3000", alias="TELEMETRY_CORS_ORIGINS")
    api_key_salt: str = Field(default="replace-me", alias="TELEMETRY_API_KEY_SALT")
    allow_anonymous_ingest: bool = Field(default=True, alias="TELEMETRY_ALLOW_ANONYMOUS_INGEST")
    active_session_window_minutes: int = Field(default=5, alias="TELEMETRY_ACTIVE_SESSION_WINDOW_MINUTES")
    bootstrap_api_key: str = Field(default="demo-key", alias="TELEMETRY_BOOTSTRAP_API_KEY")
    bootstrap_organization_slug: str = Field(default="demo-org", alias="TELEMETRY_BOOTSTRAP_ORGANIZATION_SLUG")
    bootstrap_organization_name: str = Field(default="Demo Org", alias="TELEMETRY_BOOTSTRAP_ORGANIZATION_NAME")
    bootstrap_project_slug: str = Field(default="demo-project", alias="TELEMETRY_BOOTSTRAP_PROJECT_SLUG")
    bootstrap_project_name: str = Field(default="Demo Project", alias="TELEMETRY_BOOTSTRAP_PROJECT_NAME")
    bootstrap_user_email: str = Field(default="demo@example.com", alias="TELEMETRY_BOOTSTRAP_USER_EMAIL")
    bootstrap_user_display_name: str = Field(default="Demo User", alias="TELEMETRY_BOOTSTRAP_USER_DISPLAY_NAME")
    bootstrap_budget_usd: float = Field(default=1000.0, alias="TELEMETRY_BOOTSTRAP_BUDGET_USD")

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
