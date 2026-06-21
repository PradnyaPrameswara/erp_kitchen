"""
Auth Module — SQLAlchemy Models
Defines User model with role-based access control.
Compatible with both SQLite (dev) and PostgreSQL (production).
"""

import uuid
import enum
from datetime import datetime
from sqlalchemy import (
    Column, String, Boolean, DateTime, Text
)
from app.database import Base


class UserRole(str, enum.Enum):
    """System roles with hierarchical permissions."""
    STAFF = "STAFF"
    ADMIN = "ADMIN"
    MANAGER = "MANAGER"


class User(Base):
    """
    User account model.
    Supports RBAC with three tiers: Staff, Admin, Manager.
    Uses String-based UUID for SQLite compatibility.
    """
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    username = Column(String(50), unique=True, nullable=False, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(Text, nullable=False)
    full_name = Column(String(100), nullable=False, default="")
    role = Column(
        String(20),
        nullable=False,
        default=UserRole.STAFF.value,
    )
    is_active = Column(Boolean, default=True, nullable=False)
    last_login = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False
    )

    @property
    def role_enum(self) -> UserRole:
        return UserRole(self.role)

    def __repr__(self):
        return f"<User {self.username} ({self.role})>"
