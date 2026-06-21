"""
Audit Module — SQLAlchemy Model
Tracks all data mutations for compliance and traceability.
Compatible with both SQLite (dev) and PostgreSQL (production).
"""

import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, JSON
from app.database import Base


class AuditLog(Base):
    """
    Immutable audit trail record.
    Logs every CREATE, UPDATE, DELETE operation with before/after snapshots.
    """
    __tablename__ = "audit_log"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    action = Column(String(20), nullable=False)  # CREATE | UPDATE | DELETE
    entity_type = Column(String(100), nullable=False)  # e.g. "SalesOrder", "User"
    entity_id = Column(String(255), nullable=False)
    old_values = Column(JSON, nullable=True)
    new_values = Column(JSON, nullable=True)
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    def __repr__(self):
        return f"<AuditLog {self.action} {self.entity_type}:{self.entity_id}>"
