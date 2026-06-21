"""
Sales Module — Business Logic Service
Handles order creation, totals, and status updates.
"""

import uuid
from datetime import datetime, timezone
from typing import List, Optional, Tuple

from sqlalchemy import select, func, nulls_last
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.sales.models import SalesOrder, OrderItem, OrderStatus
from app.sales.schemas import SalesOrderCreate
from app.inventory.models import Product, StockBatch, ProductType
from app.customers.models import Customer
from app.recipes.service import get_recipe_by_product_id, calculate_recipe_cogs


def generate_order_number() -> str:
    stamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    return f"ORD-{stamp}-{uuid.uuid4().hex[:6].upper()}"


async def get_order_by_id(db: AsyncSession, order_id: str) -> Optional[SalesOrder]:
    result = await db.execute(
        select(SalesOrder)
        .options(
            selectinload(SalesOrder.items).selectinload(OrderItem.product),
            selectinload(SalesOrder.customer),
        )
        .where(SalesOrder.id == order_id)
    )
    return result.scalar_one_or_none()


async def get_orders(
    db: AsyncSession,
    page: int = 1,
    page_size: int = 20,
    statuses: Optional[List[OrderStatus]] = None,
) -> Tuple[List[SalesOrder], int]:
    query = select(SalesOrder).options(
        selectinload(SalesOrder.items).selectinload(OrderItem.product),
        selectinload(SalesOrder.customer),
    )

    if statuses:
        status_values = [s.value if isinstance(s, OrderStatus) else str(s) for s in statuses]
        query = query.where(SalesOrder.status.in_(status_values))

    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    offset = (page - 1) * page_size
    query = query.order_by(SalesOrder.created_at.desc()).offset(offset).limit(page_size)
    result = await db.execute(query)
    orders = list(result.scalars().all())

    return orders, total


async def create_order(
    db: AsyncSession,
    data: SalesOrderCreate,
    user_id: Optional[str],
) -> SalesOrder:
    if data.customer_id:
        customer = await db.execute(
            select(Customer).where(Customer.id == data.customer_id)
        )
        if customer.scalar_one_or_none() is None:
            raise ValueError("Customer not found")

    product_ids = [item.product_id for item in data.items]
    result = await db.execute(select(Product).where(Product.id.in_(product_ids)))
    products = {p.id: p for p in result.scalars().all()}

    if len(products) != len(product_ids):
        raise ValueError("One or more products were not found")

    order = SalesOrder(
        id=str(uuid.uuid4()),
        order_number=generate_order_number(),
        order_name=data.order_name,
        table_number=data.table_number,
        order_type=data.order_type.value,
        customer_id=data.customer_id,
        status=OrderStatus.IN_PROGRESS.value,
        total_amount=0.0,
        total_cogs=0.0,
        user_id=user_id,
    )

    total_amount = 0.0
    total_cogs = 0.0

    for item in data.items:
        product = products[item.product_id]
        if product.product_type == ProductType.FINISHED_GOOD.value and not product.is_published:
            raise ValueError("Menu item is not published")
        unit_price = product.base_price
        unit_cost = await _get_unit_cost(db, product)
        subtotal = unit_price * item.quantity

        order_item = OrderItem(
            id=str(uuid.uuid4()),
            product_id=product.id,
            quantity=item.quantity,
            unit_price=unit_price,
            unit_cost=unit_cost,
            subtotal=subtotal,
            notes=item.notes,
        )
        order.items.append(order_item)

        total_amount += subtotal
        total_cogs += unit_cost * item.quantity

    order.total_amount = total_amount
    order.total_cogs = total_cogs

    db.add(order)
    await db.flush()

    # Reduce ingredient stock if recipe exists
    await _consume_stock_for_order(db, data, products)

    await db.refresh(order)
    return await get_order_by_id(db, order.id)


async def update_order_status(
    db: AsyncSession,
    order_id: str,
    status: OrderStatus,
) -> Optional[SalesOrder]:
    order = await get_order_by_id(db, order_id)
    if order is None:
        return None

    order.status = status.value if isinstance(status, OrderStatus) else str(status)
    order.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(order)
    return order


async def _get_unit_cost(db: AsyncSession, product: Product) -> float:
    if product.product_type == ProductType.FINISHED_GOOD.value:
        recipe = await get_recipe_by_product_id(db, product.id)
        if recipe:
            return calculate_recipe_cogs(recipe)
    return product.average_cost


async def _consume_stock_for_order(
    db: AsyncSession,
    data: SalesOrderCreate,
    products: dict[str, Product],
) -> None:
    for item in data.items:
        product = products[item.product_id]
        if product.product_type == ProductType.RAW_MATERIAL.value:
            await _consume_stock_batches(db, product, item.quantity)
            continue

        recipe = await get_recipe_by_product_id(db, product.id)
        if not recipe:
            continue

        for ingredient in recipe.items:
            if ingredient.ingredient is None:
                continue
            required_qty = ingredient.quantity * item.quantity
            await _consume_stock_batches(db, ingredient.ingredient, required_qty)


async def _consume_stock_batches(
    db: AsyncSession,
    product: Product,
    quantity: float,
) -> None:
    if quantity <= 0:
        return

    result = await db.execute(
        select(StockBatch)
        .where(
            StockBatch.product_id == product.id,
            StockBatch.remaining_quantity > 0,
        )
        .order_by(nulls_last(StockBatch.expiration_date), StockBatch.received_date)
    )
    batches = list(result.scalars().all())

    remaining = quantity
    for batch in batches:
        if remaining <= 0:
            break
        take = min(batch.remaining_quantity, remaining)
        batch.remaining_quantity -= take
        remaining -= take

    product.current_stock = max(0.0, product.current_stock - quantity)
    product.updated_at = datetime.utcnow()
    await db.flush()
