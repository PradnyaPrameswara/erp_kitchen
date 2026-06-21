"""
F&B ERP System — Application Configuration
Loads settings from environment variables with validation via Pydantic.
"""

from pydantic_settings import BaseSettings
from pydantic import Field
from functools import lru_cache
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"


class Settings(BaseSettings):
    """Application settings loaded from .env file."""

    # ─── App ─────────────────────────────────────
    APP_NAME: str = "F&B ERP System"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True

    # ─── Database ────────────────────────────────
    DATABASE_URL: str = Field(
        default="postgresql+asyncpg://erp_admin:erp_secret_2024@localhost:5432/erp_fnb"
    )

    # ─── Redis ───────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"

    # ─── JWT ─────────────────────────────────────
    JWT_SECRET_KEY: str = "fb-erp-super-secret-key-change-in-production-2024"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ─── CORS ────────────────────────────────────
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # ─── Default Admin ───────────────────────────
    DEFAULT_ADMIN_USERNAME: str = "admin"
    DEFAULT_ADMIN_PASSWORD: str = "admin123"
    DEFAULT_ADMIN_EMAIL: str = "admin@erpfnb.com"

    # ─── Default Manager ─────────────────────────
    DEFAULT_MANAGER_USERNAME: str = "manager"
    DEFAULT_MANAGER_PASSWORD: str = "manager123"
    DEFAULT_MANAGER_EMAIL: str = "manager@erpfnb.com"

    # ─── Default Staff ───────────────────────────
    DEFAULT_STAFF_USERNAME: str = "staff"
    DEFAULT_STAFF_PASSWORD: str = "staff123"
    DEFAULT_STAFF_EMAIL: str = "staff@erpfnb.com"

    # ─── Procurement Approval ────────────────────
    PO_APPROVAL_THRESHOLD: int = 2_000_000

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",")]

    class Config:
        env_file = str(ENV_FILE)
        env_file_encoding = "utf-8"
        case_sensitive = True


@lru_cache()
def get_settings() -> Settings:
    """Cached settings instance — created once, reused everywhere."""
    return Settings()
