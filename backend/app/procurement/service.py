"""
Procurement Module — Business Logic Service
"""

import uuid
from datetime import datetime, timezone
from typing import Optional, Tuple, List

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.procurement.models import Supplier, PurchaseOrder, PurchaseOrderItem, ProcurementStatus
from app.procurement.schemas import SupplierCreate, SupplierUpdate, PurchaseOrderCreate, ReceivePurchaseOrderRequest
from app.inventory.models import Product
from app.inventory.schemas import ReceiveStockRequest
from app.inventory.service import receive_stock
from app.config import get_settings

settings = get_settings()


def generate_po_number() -> str:
    stamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    return f"PO-{stamp}-{uuid.uuid4().hex[:6].upper()}"


async def get_supplier_by_id(db: AsyncSession, supplier_id: str) -> Optional[Supplier]:
    result = await db.execute(select(Supplier).where(Supplier.id == supplier_id))
    return result.scalar_one_or_none()


async def get_supplier_by_name(db: AsyncSession, name: str) -> Optional[Supplier]:
    result = await db.execute(select(Supplier).where(Supplier.name == name))
    return result.scalar_one_or_none()


async def get_suppliers(db: AsyncSession) -> List[Supplier]:
    result = await db.execute(select(Supplier).order_by(Supplier.name))
    return list(result.scalars().all())


async def create_supplier(db: AsyncSession, data: SupplierCreate) -> Supplier:
    supplier = Supplier(
        id=str(uuid.uuid4()),
        name=data.name,
        email=data.email,
        phone=data.phone,
        address=data.address,
    )
    db.add(supplier)
    await db.flush()
    await db.refresh(supplier)
    return supplier


async def update_supplier(
    db: AsyncSession,
    supplier_id: str,
    data: SupplierUpdate,
) -> Optional[Supplier]:
    supplier = await get_supplier_by_id(db, supplier_id)
    if supplier is None:
        return None

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(supplier, field, value)

    supplier.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(supplier)
    return supplier


async def get_purchase_orders(
    db: AsyncSession,
    page: int = 1,
    page_size: int = 20,
) -> Tuple[List[PurchaseOrder], int]:
    query = select(PurchaseOrder).options(
        selectinload(PurchaseOrder.items).selectinload(PurchaseOrderItem.product),
        selectinload(PurchaseOrder.supplier),
    )

    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    offset = (page - 1) * page_size
    query = query.order_by(PurchaseOrder.created_at.desc()).offset(offset).limit(page_size)
    result = await db.execute(query)
    return list(result.scalars().all()), total


async def get_purchase_order_by_id(db: AsyncSession, po_id: str) -> Optional[PurchaseOrder]:
    result = await db.execute(
        select(PurchaseOrder)
        .options(
            selectinload(PurchaseOrder.items).selectinload(PurchaseOrderItem.product),
            selectinload(PurchaseOrder.supplier),
        )
        .where(PurchaseOrder.id == po_id)
    )
    return result.scalar_one_or_none()


async def create_purchase_order(db: AsyncSession, data: PurchaseOrderCreate) -> PurchaseOrder:
    supplier = await get_supplier_by_id(db, data.supplier_id)
    if supplier is None:
        raise ValueError("Supplier not found")

    product_ids = [item.product_id for item in data.items]
    result = await db.execute(select(Product).where(Product.id.in_(product_ids)))
    products = {p.id: p for p in result.scalars().all()}

    if len(products) != len(product_ids):
        raise ValueError("One or more products were not found")

    total = 0.0
    for item in data.items:
        product = products[item.product_id]
        subtotal = item.quantity * item.unit_cost
        total += subtotal

    status = (
        ProcurementStatus.PENDING_APPROVAL.value
        if total >= settings.PO_APPROVAL_THRESHOLD
        else ProcurementStatus.APPROVED.value
    )

    po = PurchaseOrder(
        id=str(uuid.uuid4()),
        po_number=generate_po_number(),
        supplier_id=supplier.id,
        status=status,
        total_amount=0.0,
    )

    for item in data.items:
        product = products[item.product_id]
        subtotal = item.quantity * item.unit_cost
        po_item = PurchaseOrderItem(
            id=str(uuid.uuid4()),
            product_id=product.id,
            quantity=item.quantity,
            unit_cost=item.unit_cost,
            subtotal=subtotal,
            notes=item.notes,
        )
        po.items.append(po_item)

    po.total_amount = total
    db.add(po)
    await db.flush()
    await db.refresh(po)
    return await get_purchase_order_by_id(db, po.id)


async def approve_purchase_order(
    db: AsyncSession,
    po_id: str,
    approver_id: str,
) -> Optional[PurchaseOrder]:
    po = await get_purchase_order_by_id(db, po_id)
    if po is None:
        return None

    if po.status != ProcurementStatus.PENDING_APPROVAL.value:
        raise ValueError("Purchase order is not pending approval")

    po.status = ProcurementStatus.APPROVED.value
    po.approved_by = approver_id
    po.approved_at = datetime.utcnow()
    po.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(po)
    return await get_purchase_order_by_id(db, po.id)


async def update_purchase_order_status(
    db: AsyncSession,
    po_id: str,
    status: ProcurementStatus,
) -> Optional[PurchaseOrder]:
    po = await get_purchase_order_by_id(db, po_id)
    if po is None:
        return None

    po.status = status.value if hasattr(status, "value") else str(status)
    po.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(po)
    return await get_purchase_order_by_id(db, po.id)


async def receive_purchase_order(db: AsyncSession, po_id: str, data: ReceivePurchaseOrderRequest) -> Optional[PurchaseOrder]:
    po = await get_purchase_order_by_id(db, po_id)
    if po is None:
        return None

    if po.status in [ProcurementStatus.RECEIVED.value, ProcurementStatus.CANCELLED.value]:
        raise ValueError("Purchase order cannot be received")

    if po.status != ProcurementStatus.APPROVED.value:
        raise ValueError("Purchase order must be approved before receiving")

    # Map expiration dates from request
    expiration_map = {item.product_id: item.expiration_date for item in data.items}

    for index, item in enumerate(po.items, start=1):
        batch_number = f"{po.po_number}-{index}"
        request = ReceiveStockRequest(
            product_id=item.product_id,
            batch_number=batch_number,
            quantity=item.quantity,
            unit_cost=item.unit_cost,
            expiration_date=expiration_map.get(item.product_id)
        )
        await receive_stock(db, request)

    po.status = ProcurementStatus.RECEIVED.value
    po.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(po)
    return await get_purchase_order_by_id(db, po.id)
