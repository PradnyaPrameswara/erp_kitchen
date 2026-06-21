"""
F&B ERP System — Main FastAPI Application
Entry point that initializes the app, mounts routers, and handles startup events.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import engine, Base, AsyncSessionLocal
from app.auth.router import router as auth_router, users_router
from app.inventory.router import router as inventory_router
from app.sales.router import router as sales_router
from app.procurement.router import router as procurement_router
from app.recipes.router import router as recipes_router
from app.customers.router import router as customers_router
from app.dashboard.router import router as dashboard_router
from app.auth.service import seed_default_users

settings = get_settings()


# ─── Lifespan Event Handler ──────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Startup: Create tables & seed default admin.
    Shutdown: Dispose database engine.
    """
    # ── Startup ──
    print("[INFO] Starting F&B ERP System...")

    # Create all tables (dev mode — use Alembic in production)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("[OK] Database tables created/verified")

    # Seed default admin
    async with AsyncSessionLocal() as session:
        await seed_default_users(session)
        await session.commit()

    yield

    # ── Shutdown ──
    await engine.dispose()
    print("[INFO] F&B ERP System shut down")


# ─── App Factory ─────────────────────────────────
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="End-to-end ERP/CRM system for Food & Beverage operations",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    lifespan=lifespan,
)


# ─── CORS Middleware ─────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Mount API Routers ──────────────────────────
API_PREFIX = "/api/v1"

app.include_router(auth_router, prefix=API_PREFIX)
app.include_router(users_router, prefix=API_PREFIX)
app.include_router(inventory_router, prefix=API_PREFIX)
app.include_router(sales_router, prefix=API_PREFIX)
app.include_router(procurement_router, prefix=API_PREFIX)
app.include_router(recipes_router, prefix=API_PREFIX)
app.include_router(customers_router, prefix=API_PREFIX)
app.include_router(dashboard_router, prefix=API_PREFIX)


# ─── Health Check ────────────────────────────────
@app.get("/api/health", tags=["System"])
async def health_check():
    """System health check endpoint."""
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }
