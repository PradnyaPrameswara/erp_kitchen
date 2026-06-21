"""
Procurement Module — Pydantic Schemas
"""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field
from app.procurement.models import ProcurementStatus


class SupplierCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: Optional[str] = Field(None, max_length=255)
    phone: Optional[str] = Field(None, max_length=30)
    address: Optional[str] = None


class SupplierUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    email: Optional[str] = Field(None, max_length=255)
    phone: Optional[str] = Field(None, max_length=30)
    address: Optional[str] = None
    is_active: Optional[bool] = None


class SupplierResponse(BaseModel):
    id: str
    name: str
    email: Optional[str]
    phone: Optional[str]
    address: Optional[str]
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class PurchaseOrderItemCreate(BaseModel):
    product_id: str
    quantity: float = Field(..., gt=0)
    unit_cost: float = Field(..., ge=0)
    notes: Optional[str] = None


class PurchaseOrderCreate(BaseModel):
    supplier_id: str
    items: List[PurchaseOrderItemCreate] = Field(..., min_items=1)


class PurchaseOrderStatusUpdate(BaseModel):
    status: ProcurementStatus


class PurchaseOrderItemResponse(BaseModel):
    id: str
    product_id: str
    product_name: Optional[str]
    quantity: float
    unit_cost: float
    subtotal: float
    notes: Optional[str]

    class Config:
        from_attributes = True


class PurchaseOrderResponse(BaseModel):
    id: str
    po_number: str
    supplier_id: str
    supplier_name: Optional[str]
    status: str
    total_amount: float
    approved_by: Optional[str]
    approved_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    items: List[PurchaseOrderItemResponse]

    class Config:
        from_attributes = True



class ReceivePOItemExpiration(BaseModel):
    product_id: str
    expiration_date: Optional[datetime] = None

class ReceivePurchaseOrderRequest(BaseModel):
    items: List[ReceivePOItemExpiration]

class PurchaseOrderListResponse(BaseModel):
    purchase_orders: List[PurchaseOrderResponse]
    total: int
    page: int
    page_size: int
