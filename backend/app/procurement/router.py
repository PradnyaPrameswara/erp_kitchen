"""
Procurement Module — API Router
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.auth.models import User, UserRole
from app.auth.dependencies import require_role, AdminOrManagerDep
from app.procurement.schemas import (
    SupplierCreate,
    SupplierUpdate,
    SupplierResponse,
    PurchaseOrderCreate,
    PurchaseOrderResponse,
    PurchaseOrderListResponse,
    PurchaseOrderStatusUpdate,
    ReceivePurchaseOrderRequest,
)
from app.procurement.service import (
    get_suppliers,
    get_supplier_by_name,
    create_supplier,
    update_supplier,
    get_purchase_orders,
    get_purchase_order_by_id,
    create_purchase_order,
    approve_purchase_order,
    update_purchase_order_status,
    receive_purchase_order,
)

router = APIRouter(prefix="/procurement", tags=["Procurement"])



@router.get("/suppliers", response_model=list[SupplierResponse])
async def list_suppliers(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    suppliers = await get_suppliers(db)
    return [SupplierResponse.model_validate(s) for s in suppliers]


@router.post("/suppliers", response_model=SupplierResponse, status_code=status.HTTP_201_CREATED)
async def create_new_supplier(
    data: SupplierCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    existing = await get_supplier_by_name(db, data.name)
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Supplier already exists")

    supplier = await create_supplier(db, data)
    return SupplierResponse.model_validate(supplier)


@router.patch("/suppliers/{supplier_id}", response_model=SupplierResponse)
async def update_existing_supplier(
    supplier_id: str,
    data: SupplierUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    supplier = await update_supplier(db, supplier_id, data)
    if supplier is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")
    return SupplierResponse.model_validate(supplier)


@router.get("/purchase-orders", response_model=PurchaseOrderListResponse)
async def list_purchase_orders(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    orders, total = await get_purchase_orders(db, page, page_size)
    return PurchaseOrderListResponse(
        purchase_orders=[PurchaseOrderResponse.model_validate(po) for po in orders],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("/purchase-orders", response_model=PurchaseOrderResponse, status_code=status.HTTP_201_CREATED)
async def create_new_purchase_order(
    data: PurchaseOrderCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    try:
        po = await create_purchase_order(db, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    return PurchaseOrderResponse.model_validate(po)


@router.get("/purchase-orders/{po_id}", response_model=PurchaseOrderResponse)
async def get_purchase_order(
    po_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    po = await get_purchase_order_by_id(db, po_id)
    if po is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase order not found")
    return PurchaseOrderResponse.model_validate(po)


@router.patch("/purchase-orders/{po_id}/status", response_model=PurchaseOrderResponse)
async def update_purchase_order(
    po_id: str,
    data: PurchaseOrderStatusUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    po = await update_purchase_order_status(db, po_id, data.status)
    if po is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase order not found")
    return PurchaseOrderResponse.model_validate(po)


@router.post("/purchase-orders/{po_id}/receive", response_model=PurchaseOrderResponse)
async def receive_purchase_order_items(
    po_id: str,
    data: ReceivePurchaseOrderRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    try:
        po = await receive_purchase_order(db, po_id, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    if po is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase order not found")
    return PurchaseOrderResponse.model_validate(po)


@router.post("/purchase-orders/{po_id}/approve", response_model=PurchaseOrderResponse)
async def approve_purchase_order_request(
    po_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: AdminOrManagerDep,
):
    try:
        po = await approve_purchase_order(db, po_id, current_user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    if po is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase order not found")
    return PurchaseOrderResponse.model_validate(po)
