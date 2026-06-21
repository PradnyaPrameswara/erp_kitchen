"""
Auth Module — Business Logic Service
Handles password hashing, JWT creation/validation, user CRUD.
"""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from jose import JWTError, jwt
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
import bcrypt

from app.config import get_settings
from app.auth.models import User, UserRole
from app.auth.schemas import (
    UserCreate,
    UserUpdate,
    TokenResponse,
)

settings = get_settings()

def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against its hash."""
    try:
        return bcrypt.checkpw(
            plain_password.encode('utf-8'), 
            hashed_password.encode('utf-8')
        )
    except ValueError:
        return False


# ─── JWT Token Management ───────────────────────

def create_access_token(user_id: str, role: str) -> str:
    """Create a short-lived JWT access token."""
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES
    )
    payload = {
        "sub": user_id,
        "role": role,
        "type": "access",
        "exp": expire,
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    """Create a long-lived JWT refresh token."""
    expire = datetime.now(timezone.utc) + timedelta(
        days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS
    )
    payload = {
        "sub": user_id,
        "type": "refresh",
        "exp": expire,
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    """Decode and validate a JWT token. Raises JWTError on failure."""
    return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])


def create_token_pair(user: User) -> TokenResponse:
    """Generate both access and refresh tokens for a user."""
    access_token = create_access_token(str(user.id), user.role)
    refresh_token = create_refresh_token(str(user.id))
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


# ─── User Authentication ────────────────────────

async def authenticate_user(
    db: AsyncSession, username: str, password: str
) -> Optional[User]:
    """
    Authenticate user by username and password.
    Returns User if valid, None if invalid credentials.
    """
    result = await db.execute(
        select(User).where(User.username == username, User.is_active == True)
    )
    user = result.scalar_one_or_none()

    if user is None or not verify_password(password, user.password_hash):
        return None

    # Update last login
    user.last_login = datetime.utcnow()
    return user


# ─── User CRUD ───────────────────────────────────

async def get_user_by_id(db: AsyncSession, user_id: str) -> Optional[User]:
    """Fetch a single user by their ID."""
    result = await db.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()


async def get_user_by_username(db: AsyncSession, username: str) -> Optional[User]:
    """Fetch a single user by their username."""
    result = await db.execute(select(User).where(User.username == username))
    return result.scalar_one_or_none()


async def get_users(
    db: AsyncSession, page: int = 1, page_size: int = 20
) -> tuple[list[User], int]:
    """Fetch paginated list of users with total count."""
    # Count total
    count_result = await db.execute(select(func.count()).select_from(User))
    total = count_result.scalar()

    # Fetch page
    offset = (page - 1) * page_size
    result = await db.execute(
        select(User)
        .order_by(User.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    users = list(result.scalars().all())

    return users, total


async def create_user(db: AsyncSession, data: UserCreate) -> User:
    """Create a new user with hashed password."""
    user = User(
        id=str(uuid.uuid4()),
        username=data.username,
        email=data.email,
        password_hash=hash_password(data.password),
        full_name=data.full_name,
        role=data.role.value if isinstance(data.role, UserRole) else data.role,
    )
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return user


async def update_user(
    db: AsyncSession, user_id: str, data: UserUpdate
) -> Optional[User]:
    """Update user fields (partial update)."""
    user = await get_user_by_id(db, user_id)
    if user is None:
        return None

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if field == 'role' and isinstance(value, UserRole):
            value = value.value
        setattr(user, field, value)

    user.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(user)
    return user


async def delete_user(db: AsyncSession, user_id: str) -> bool:
    """Soft-delete a user by deactivating their account."""
    user = await get_user_by_id(db, user_id)
    if user is None:
        return False

    user.is_active = False
    user.updated_at = datetime.utcnow()
    return True


# ─── Seed Default Users ─────────────────────────

async def seed_default_users(db: AsyncSession) -> None:
    """Create default admin, manager, and staff users if missing."""
    defaults = [
        {
            "username": settings.DEFAULT_ADMIN_USERNAME,
            "email": settings.DEFAULT_ADMIN_EMAIL,
            "password": settings.DEFAULT_ADMIN_PASSWORD,
            "full_name": "System Administrator",
            "role": UserRole.ADMIN.value,
        },
        {
            "username": settings.DEFAULT_MANAGER_USERNAME,
            "email": settings.DEFAULT_MANAGER_EMAIL,
            "password": settings.DEFAULT_MANAGER_PASSWORD,
            "full_name": "Default Manager",
            "role": UserRole.MANAGER.value,
        },
        {
            "username": settings.DEFAULT_STAFF_USERNAME,
            "email": settings.DEFAULT_STAFF_EMAIL,
            "password": settings.DEFAULT_STAFF_PASSWORD,
            "full_name": "Default Staff",
            "role": UserRole.STAFF.value,
        },
    ]

    for entry in defaults:
        existing = await get_user_by_username(db, entry["username"])
        if existing is not None:
            if existing.role != entry["role"]:
                existing.role = entry["role"]
                existing.updated_at = datetime.utcnow()
            continue

        user = User(
            id=str(uuid.uuid4()),
            username=entry["username"],
            email=entry["email"],
            password_hash=hash_password(entry["password"]),
            full_name=entry["full_name"],
            role=entry["role"],
        )
        db.add(user)

    await db.flush()
    print(f"[OK] Default admin user created: {settings.DEFAULT_ADMIN_USERNAME}")
