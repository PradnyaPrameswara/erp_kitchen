"""
Customers Module — Business Logic Service
"""

import uuid
from datetime import datetime, timezone
from typing import Optional, Tuple, List

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.customers.models import Customer
from app.customers.schemas import CustomerCreate, CustomerUpdate


async def get_customer_by_id(db: AsyncSession, customer_id: str) -> Optional[Customer]:
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    return result.scalar_one_or_none()


async def get_customer_by_email(db: AsyncSession, email: str) -> Optional[Customer]:
    result = await db.execute(select(Customer).where(Customer.email == email))
    return result.scalar_one_or_none()


async def get_customers(
    db: AsyncSession,
    page: int = 1,
    page_size: int = 20,
    include_inactive: bool = False,
) -> Tuple[List[Customer], int]:
    query = select(Customer)
    if not include_inactive:
        query = query.where(Customer.is_active == True)

    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    offset = (page - 1) * page_size
    query = query.order_by(Customer.created_at.desc()).offset(offset).limit(page_size)
    result = await db.execute(query)
    return list(result.scalars().all()), total


async def create_customer(db: AsyncSession, data: CustomerCreate) -> Customer:
    customer = Customer(
        id=str(uuid.uuid4()),
        full_name=data.full_name,
        email=data.email,
        phone=data.phone,
        tier=data.tier.value if hasattr(data.tier, "value") else str(data.tier),
        loyalty_points=data.loyalty_points,
        notes=data.notes,
    )
    db.add(customer)
    await db.flush()
    await db.refresh(customer)
    return customer


async def update_customer(
    db: AsyncSession,
    customer_id: str,
    data: CustomerUpdate,
) -> Optional[Customer]:
    customer = await get_customer_by_id(db, customer_id)
    if customer is None:
        return None

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if field == "tier" and hasattr(value, "value"):
            value = value.value
        setattr(customer, field, value)

    customer.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(customer)
    return customer


async def deactivate_customer(db: AsyncSession, customer_id: str) -> bool:
    customer = await get_customer_by_id(db, customer_id)
    if customer is None:
        return False

    customer.is_active = False
    customer.updated_at = datetime.utcnow()
    return True
