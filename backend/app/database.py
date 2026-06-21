"""
F&B ERP System — Async Database Engine & Session Factory
Supports both SQLite (dev) and PostgreSQL (production).
"""

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase
from app.config import get_settings

settings = get_settings()

# ─── Detect database backend ────────────────────
is_sqlite = settings.DATABASE_URL.startswith("sqlite")

# ─── Engine kwargs (SQLite doesn't support pool_size) ──
engine_kwargs: dict = {
    "echo": settings.DEBUG,
}

if not is_sqlite:
    engine_kwargs.update({
        "pool_size": 20,
        "max_overflow": 10,
        "pool_pre_ping": True,
    })

# For SQLite, we need connect_args to allow multi-threading
if is_sqlite:
    engine_kwargs["connect_args"] = {"check_same_thread": False}

# ─── Async Engine ────────────────────────────────
engine = create_async_engine(settings.DATABASE_URL, **engine_kwargs)

# ─── Session Factory ─────────────────────────────
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


# ─── Base Model ──────────────────────────────────
class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""
    pass


# ─── Dependency: Get DB Session ──────────────────
async def get_db() -> AsyncSession:
    """
    FastAPI dependency that yields an async database session.
    Automatically commits on success, rolls back on error.
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
