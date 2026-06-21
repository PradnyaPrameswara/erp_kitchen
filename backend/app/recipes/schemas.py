"""
Recipes Module — Pydantic Schemas
"""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


class RecipeItemCreate(BaseModel):
    ingredient_id: str
    quantity: float = Field(..., gt=0)
    unit_of_measure: Optional[str] = Field(None, max_length=20)


class RecipeCreate(BaseModel):
    product_id: str
    notes: Optional[str] = None
    items: List[RecipeItemCreate] = Field(..., min_items=1)


class RecipeUpdate(BaseModel):
    notes: Optional[str] = None
    items: Optional[List[RecipeItemCreate]] = None


class RecipeItemResponse(BaseModel):
    id: str
    ingredient_id: str
    ingredient_name: Optional[str]
    quantity: float
    unit_of_measure: Optional[str]
    unit_cost: float

    class Config:
        from_attributes = True


class RecipeResponse(BaseModel):
    id: str
    product_id: str
    product_name: Optional[str]
    notes: Optional[str]
    total_cogs: float
    created_at: datetime
    updated_at: datetime
    items: List[RecipeItemResponse]

    class Config:
        from_attributes = True


class RecipeListResponse(BaseModel):
    recipes: List[RecipeResponse]
    total: int
    page: int
    page_size: int
