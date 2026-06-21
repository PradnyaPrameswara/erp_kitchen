"""
Audit Module — Service Layer
Provides utility functions for creating audit log entries.
"""

from uuid import UUID
from typing import Optional, Any
from sqlalchemy.ext.asyncio import AsyncSession

from app.audit.models import AuditLog


async def create_audit_log(
    db: AsyncSession,
    user_id: Optional[UUID],
    action: str,
    entity_type: str,
    entity_id: str,
    old_values: Optional[dict[str, Any]] = None,
    new_values: Optional[dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
) -> AuditLog:
    """
    Record an audit log entry for a data mutation.
    Called by service layers after any CREATE, UPDATE, or DELETE operation.
    """
    log = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        old_values=old_values,
        new_values=new_values,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.add(log)
    await db.flush()
    return log
