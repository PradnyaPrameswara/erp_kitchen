"""
Dashboard Module — API Router
"""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.auth.models import User, UserRole
from app.auth.dependencies import require_role
from app.sales.models import SalesOrder, OrderItem, OrderStatus
from app.inventory.models import Product
from app.customers.models import Customer
from app.procurement.models import PurchaseOrder, ProcurementStatus, Supplier
from app.dashboard.schemas import (
    DashboardKpiResponse,
    DashboardTopItem,
    DashboardRecentOrder,
    DashboardSummaryResponse,
    NotificationItem,
    NotificationsResponse,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

StaffDep = Annotated[User, Depends(require_role(UserRole.STAFF, UserRole.ADMIN, UserRole.MANAGER))]


@router.get("/summary", response_model=DashboardSummaryResponse)
async def get_dashboard_summary(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: StaffDep,
):
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)

    orders_query = select(SalesOrder).where(
        SalesOrder.created_at >= today_start,
        SalesOrder.status != OrderStatus.CANCELLED.value,
    )

    orders_count = (await db.execute(select(func.count()).select_from(orders_query.subquery()))).scalar() or 0
    revenue_today = (await db.execute(select(func.coalesce(func.sum(SalesOrder.total_amount), 0)).where(
        SalesOrder.created_at >= today_start,
        SalesOrder.status != OrderStatus.CANCELLED.value,
    ))).scalar() or 0.0
    cogs_today = (await db.execute(select(func.coalesce(func.sum(SalesOrder.total_cogs), 0)).where(
        SalesOrder.created_at >= today_start,
        SalesOrder.status != OrderStatus.CANCELLED.value,
    ))).scalar() or 0.0

    low_stock = (await db.execute(
        select(func.count()).select_from(Product).where(
            Product.is_active == True,
            Product.current_stock <= Product.minimum_stock_level,
        )
    )).scalar() or 0

    active_customers = (await db.execute(
        select(func.count()).select_from(Customer).where(Customer.is_active == True)
    )).scalar() or 0

    cogs_ratio = (cogs_today / revenue_today) if revenue_today > 0 else 0.0

    top_items_result = await db.execute(
        select(
            Product.name.label("name"),
            func.coalesce(func.sum(OrderItem.quantity), 0).label("orders"),
            func.coalesce(func.sum(OrderItem.subtotal), 0).label("revenue"),
        )
        .join(Product, Product.id == OrderItem.product_id)
        .join(SalesOrder, SalesOrder.id == OrderItem.order_id)
        .where(
            SalesOrder.created_at >= today_start,
            SalesOrder.status != OrderStatus.CANCELLED.value,
        )
        .group_by(Product.name)
        .order_by(func.sum(OrderItem.subtotal).desc())
        .limit(5)
    )

    top_items = [
        DashboardTopItem(name=row.name, orders=float(row.orders), revenue=float(row.revenue))
        for row in top_items_result.fetchall()
    ]

    recent_orders_result = await db.execute(
        select(SalesOrder)
        .options(selectinload(SalesOrder.items))
        .where(SalesOrder.status != OrderStatus.CANCELLED.value)
        .order_by(SalesOrder.created_at.desc())
        .limit(5)
    )
    recent_orders = []
    for order in list(recent_orders_result.scalars().all()):
        recent_orders.append(
            DashboardRecentOrder(
                order_number=order.order_number,
                table_number=order.table_number,
                items=len(order.items),
                total=order.total_amount,
                status=order.status,
            )
        )

    return DashboardSummaryResponse(
        kpis=DashboardKpiResponse(
            revenue_today=float(revenue_today),
            orders_today=int(orders_count),
            cogs_ratio=float(cogs_ratio),
            low_stock_alerts=int(low_stock),
            active_customers=int(active_customers),
            avg_kitchen_time_minutes=None,
        ),
        top_items=top_items,
        recent_orders=recent_orders,
    )


@router.get("/notifications", response_model=NotificationsResponse)
async def get_notifications(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: StaffDep,
):
    """
    Return live notifications from the database:
    - Low stock alerts
    - Pending PO approvals
    - Recently received POs (last 24h)
    """
    notifications: list[NotificationItem] = []
    
    # Staff don't see back-office notifications
    if current_user.role == UserRole.STAFF.value:
        return NotificationsResponse(notifications=[], total_count=0)

    now = datetime.utcnow()

    # ── Low stock alerts ──────────────────────────
    low_stock_result = await db.execute(
        select(Product)
        .where(
            Product.is_active == True,
            Product.current_stock <= Product.minimum_stock_level,
        )
        .order_by(Product.current_stock.asc())
        .limit(20)
    )
    low_stock_products = list(low_stock_result.scalars().all())

    for product in low_stock_products:
        notifications.append(NotificationItem(
            id=str(uuid.uuid4()),
            type="low_stock",
            title="Low Stock Alert",
            message=f"{product.name}: {product.current_stock:.0f}/{product.minimum_stock_level:.0f} {product.unit_of_measure}",
            severity="warning",
            entity_id=product.id,
            created_at=now.isoformat(),
        ))

    # ── Pending PO approvals ──────────────────────
    pending_pos_result = await db.execute(
        select(PurchaseOrder)
        .options(selectinload(PurchaseOrder.supplier))
        .where(PurchaseOrder.status == ProcurementStatus.PENDING_APPROVAL.value)
        .order_by(PurchaseOrder.created_at.desc())
        .limit(10)
    )
    pending_pos = list(pending_pos_result.scalars().all())

    for po in pending_pos:
        supplier_name = po.supplier.name if po.supplier else "Unknown"
        notifications.append(NotificationItem(
            id=str(uuid.uuid4()),
            type="pending_po",
            title="PO Awaiting Approval",
            message=f"{po.po_number} from {supplier_name} — Rp {po.total_amount:,.0f}",
            severity="info",
            entity_id=po.id,
            created_at=po.created_at.isoformat() if po.created_at else now.isoformat(),
        ))

    # ── Recently received POs (last 24h) ──────────
    cutoff_24h = now - timedelta(hours=24)
    received_pos_result = await db.execute(
        select(PurchaseOrder)
        .options(selectinload(PurchaseOrder.supplier))
        .where(
            PurchaseOrder.status == ProcurementStatus.RECEIVED.value,
            PurchaseOrder.updated_at >= cutoff_24h,
        )
        .order_by(PurchaseOrder.updated_at.desc())
        .limit(5)
    )
    received_pos = list(received_pos_result.scalars().all())

    for po in received_pos:
        supplier_name = po.supplier.name if po.supplier else "Unknown"
        notifications.append(NotificationItem(
            id=str(uuid.uuid4()),
            type="received_po",
            title="Stock Received",
            message=f"{po.po_number} from {supplier_name} received",
            severity="success",
            entity_id=po.id,
            created_at=po.updated_at.isoformat() if po.updated_at else now.isoformat(),
        ))

    return NotificationsResponse(
        notifications=notifications,
        total_count=len(notifications),
    )

