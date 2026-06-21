"""
Sales Module — Pydantic Schemas
"""

from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field
from app.sales.models import OrderStatus, OrderType


class OrderItemCreate(BaseModel):
    product_id: str
    quantity: float = Field(..., gt=0)
    notes: Optional[str] = None


class SalesOrderCreate(BaseModel):
    order_type: OrderType = Field(OrderType.DINE_IN)
    order_name: Optional[str] = None
    table_number: Optional[str] = None
    customer_id: Optional[str] = None
    items: List[OrderItemCreate] = Field(..., min_items=1)


class OrderItemResponse(BaseModel):
    id: str
    product_id: str
    product_name: Optional[str] = None
    quantity: float
    unit_price: float
    unit_cost: float
    subtotal: float
    notes: Optional[str]

    class Config:
        from_attributes = True


class SalesOrderResponse(BaseModel):
    id: str
    order_number: str
    table_number: Optional[str]
    customer_id: Optional[str]
    customer_name: Optional[str] = None
    order_name: Optional[str] = None
    order_type: str
    status: str
    total_amount: float
    total_cogs: float
    user_id: Optional[str]
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemResponse]

    class Config:
        from_attributes = True


class OrderStatusUpdate(BaseModel):
    status: OrderStatus


class SalesOrderListResponse(BaseModel):
    orders: List[SalesOrderResponse]
    total: int
    page: int
    page_size: int
