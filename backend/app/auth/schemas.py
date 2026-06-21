"""
Auth Module — Pydantic Schemas
Request/response models for authentication and user management.
"""

from datetime import datetime
from pydantic import BaseModel, Field
from app.auth.models import UserRole


# ─── Auth Schemas ────────────────────────────────

class LoginRequest(BaseModel):
    """Login credentials."""
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6)


class TokenResponse(BaseModel):
    """JWT token pair returned after login."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds


class RefreshTokenRequest(BaseModel):
    """Request body for token refresh."""
    refresh_token: str


# ─── User Schemas ────────────────────────────────

class UserCreate(BaseModel):
    """Schema for creating a new user."""
    username: str = Field(..., min_length=3, max_length=50)
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=1, max_length=100)
    role: UserRole = UserRole.STAFF


class UserUpdate(BaseModel):
    """Schema for updating an existing user (partial)."""
    email: str | None = Field(None, max_length=255)
    full_name: str | None = Field(None, max_length=100)
    role: UserRole | None = None
    is_active: bool | None = None


class UserResponse(BaseModel):
    """Public user representation (no password hash)."""
    id: str
    username: str
    email: str
    full_name: str
    role: str
    is_active: bool
    last_login: datetime | None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class UserListResponse(BaseModel):
    """Paginated list of users."""
    users: list[UserResponse]
    total: int
    page: int
    page_size: int
