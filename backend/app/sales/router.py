"""
Sales Module — API Router
Endpoints for POS orders and kitchen status updates.
"""

from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.auth.models import User, UserRole
from app.auth.dependencies import get_current_user, require_role
from app.sales.models import OrderStatus
from app.sales.schemas import (
    SalesOrderCreate,
    SalesOrderResponse,
    SalesOrderListResponse,
    OrderStatusUpdate,
)
from app.sales.service import create_order, get_order_by_id, get_orders, update_order_status

router = APIRouter(prefix="/sales", tags=["Sales & POS"])

StaffDep = Annotated[User, Depends(require_role(UserRole.STAFF, UserRole.ADMIN, UserRole.MANAGER))]


@router.get("/orders", response_model=SalesOrderListResponse)
async def list_orders(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: StaffDep,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status_filter: Optional[List[OrderStatus]] = Query(None, alias="status"),
):
    orders, total = await get_orders(db, page, page_size, status_filter)
    return SalesOrderListResponse(
        orders=[SalesOrderResponse.model_validate(o) for o in orders],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("/orders", response_model=SalesOrderResponse, status_code=status.HTTP_201_CREATED)
async def create_new_order(
    data: SalesOrderCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    try:
        order = await create_order(db, data, current_user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return SalesOrderResponse.model_validate(order)


@router.get("/orders/{order_id}", response_model=SalesOrderResponse)
async def get_order(
    order_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: StaffDep,
):
    order = await get_order_by_id(db, order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return SalesOrderResponse.model_validate(order)


@router.patch("/orders/{order_id}/status", response_model=SalesOrderResponse)
async def update_status(
    order_id: str,
    data: OrderStatusUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: StaffDep,
):
    order = await update_order_status(db, order_id, data.status)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return SalesOrderResponse.model_validate(order)
