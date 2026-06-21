"""
Inventory Module — Pydantic Schemas
Request/Response validation models for inventory API.
"""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field
from app.inventory.models import ProductType


# ─── Category Schemas ────────────────────────────

class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: Optional[str] = None


class CategoryResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


# ─── Product Schemas ─────────────────────────────

class ProductCreate(BaseModel):
    sku: str = Field(..., min_length=3, max_length=50)
    name: str = Field(..., min_length=2, max_length=200)
    description: Optional[str] = None
    product_type: ProductType
    category_id: Optional[str] = None
    unit_of_measure: str = Field(..., max_length=20)
    base_price: float = Field(0.0, ge=0)
    minimum_stock_level: float = Field(0.0, ge=0)


class ProductUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=200)
    description: Optional[str] = None
    category_id: Optional[str] = None
    unit_of_measure: Optional[str] = Field(None, max_length=20)
    base_price: Optional[float] = Field(None, ge=0)
    minimum_stock_level: Optional[float] = Field(None, ge=0)
    is_active: Optional[bool] = None


class StockBatchResponse(BaseModel):
    id: str
    product_id: str
    batch_number: str
    initial_quantity: float
    remaining_quantity: float
    unit_cost: float
    received_date: datetime
    expiration_date: Optional[datetime]

    class Config:
        from_attributes = True

class ProductResponse(BaseModel):
    id: str
    sku: str
    name: str
    description: Optional[str]
    product_type: str
    category_id: Optional[str]
    unit_of_measure: str
    base_price: float
    average_cost: float
    current_stock: float
    minimum_stock_level: float
    is_active: bool
    menu_status: str
    is_published: bool
    approved_by: Optional[str]
    approved_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    category: Optional[CategoryResponse] = None
    batches: Optional[List[StockBatchResponse]] = None

    class Config:
        from_attributes = True


class ProductListResponse(BaseModel):
    products: List[ProductResponse]
    total: int
    page: int
    page_size: int


# ─── Stock Batch Schemas (Receiving Goods) ──────

class ReceiveStockRequest(BaseModel):
    product_id: str
    batch_number: str = Field(..., min_length=1, max_length=100)
    quantity: float = Field(..., gt=0)
    unit_cost: float = Field(..., ge=0)
    expiration_date: Optional[datetime] = None
