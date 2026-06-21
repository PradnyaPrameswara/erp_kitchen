"""
Inventory Module — API Router
Endpoints for managing products, categories, and stock.
Requires ADMIN or MANAGER privileges.
"""

from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.auth.models import User, UserRole
from app.auth.dependencies import require_role, AdminOnlyDep, AdminOrManagerDep, StaffDep

from app.inventory.schemas import (
    CategoryCreate, CategoryResponse,
    ProductCreate, ProductUpdate, ProductResponse, ProductListResponse,
    ReceiveStockRequest, StockBatchResponse
)
from app.inventory import service

router = APIRouter(prefix="/inventory", tags=["Inventory & Products"])

# All routes require at least ADMIN privileges


# ─── Categories ──────────────────────────────────

@router.get("/categories", response_model=List[CategoryResponse])
async def list_categories(db: Annotated[AsyncSession, Depends(get_db)], _: AdminOrManagerDep):
    """List all product categories."""
    return await service.get_categories(db)


@router.post("/categories", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
async def create_category(
    data: CategoryCreate, db: Annotated[AsyncSession, Depends(get_db)], _: AdminOrManagerDep
):
    """Create a new product category."""
    return await service.create_category(db, data)


# ─── Products ────────────────────────────────────

@router.get("/products", response_model=ProductListResponse)
async def list_products(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    type: str = Query(None, description="Filter by product type (RAW_MATERIAL or FINISHED_GOOD)"),
    menu_status: Optional[str] = Query(None, description="Filter by menu approval status"),
    is_published: Optional[bool] = Query(None, description="Filter by publish state"),
):
    """List paginated products."""
    products, total = await service.get_products(db, page, page_size, type, menu_status, is_published)
    return ProductListResponse(
        products=[ProductResponse.model_validate(p) for p in products],
        total=total,
        page=page,
        page_size=page_size
    )


@router.get("/menu", response_model=ProductListResponse)
async def list_menu_items(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: StaffDep,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
):
    """List published menu items for POS/KDS."""
    products, total = await service.get_products(
        db,
        page,
        page_size,
        type_filter="FINISHED_GOOD",
        menu_status=None,
        is_published=True,
    )
    from app.recipes.service import get_recipe_by_product_id
    
    responses = []
    for p in products:
        res = ProductResponse.model_validate(p)
        recipe = await get_recipe_by_product_id(db, p.id)
        if recipe and recipe.items:
            try:
                portions = min(
                    [int(item.ingredient.current_stock / item.quantity) 
                     for item in recipe.items 
                     if item.ingredient and item.quantity > 0],
                    default=0
                )
                res.current_stock = float(portions)
            except Exception:
                pass
        responses.append(res)

    return ProductListResponse(
        products=responses,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("/products", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
async def create_product(
    data: ProductCreate, db: Annotated[AsyncSession, Depends(get_db)], _: AdminOrManagerDep
):
    """Create a new product in the catalog."""
    existing = await service.get_product_by_sku(db, data.sku)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Product with SKU '{data.sku}' already exists."
        )
    return await service.create_product(db, data)


@router.get("/products/{product_id}", response_model=ProductResponse)
async def get_product(
    product_id: str, db: Annotated[AsyncSession, Depends(get_db)], _: AdminOrManagerDep
):
    """Get a specific product by ID."""
    product = await service.get_product_by_id(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product


@router.patch("/products/{product_id}", response_model=ProductResponse)
async def update_product(
    product_id: str, data: ProductUpdate, db: Annotated[AsyncSession, Depends(get_db)], _: AdminOrManagerDep
):
    """Update product details."""
    product = await service.update_product(db, product_id, data)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product(
    product_id: str, db: Annotated[AsyncSession, Depends(get_db)], _: AdminOnlyDep
):
    """Soft delete a product from inventory."""
    success = await service.delete_product(db, product_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return None


@router.post("/products/{product_id}/submit-approval", response_model=ProductResponse)
async def submit_menu_item_for_approval(
    product_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    """Submit a menu item for manager approval."""
    try:
        product = await service.submit_menu_for_approval(db, product_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return ProductResponse.model_validate(product)


@router.post("/products/{product_id}/approve", response_model=ProductResponse)
async def approve_menu_item(
    product_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: AdminOrManagerDep,
):
    """Approve a menu item (Manager only)."""
    try:
        product = await service.approve_menu_item(db, product_id, current_user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return ProductResponse.model_validate(product)


# ─── Stock Receiving ─────────────────────────────

@router.post("/stock/receive", response_model=StockBatchResponse, status_code=status.HTTP_201_CREATED)
async def receive_stock(
    data: ReceiveStockRequest, db: Annotated[AsyncSession, Depends(get_db)], _: AdminOrManagerDep
):
    """
    Receive stock into inventory (Creates a StockBatch and updates product quantity/cost).
    """
    try:
        return await service.receive_stock(db, data)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
