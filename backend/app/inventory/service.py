"""
Inventory Module — Business Logic Service
Handles product creation, stock receiving (FEFO), and cost calculations.
"""

import uuid
from datetime import datetime, timezone
from typing import Optional, Tuple, List

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.inventory.models import ProductCategory, Product, StockBatch, ProductType, MenuStatus
from app.inventory.schemas import CategoryCreate, ProductCreate, ProductUpdate, ReceiveStockRequest


# ─── Category Service ────────────────────────────

async def get_categories(db: AsyncSession) -> List[ProductCategory]:
    """Fetch all product categories."""
    result = await db.execute(select(ProductCategory).order_by(ProductCategory.name))
    return list(result.scalars().all())


async def create_category(db: AsyncSession, data: CategoryCreate) -> ProductCategory:
    """Create a new product category."""
    cat = ProductCategory(
        id=str(uuid.uuid4()),
        name=data.name,
        description=data.description
    )
    db.add(cat)
    await db.flush()
    await db.refresh(cat)
    return cat


# ─── Product Service ─────────────────────────────

async def get_products(
    db: AsyncSession,
    page: int = 1,
    page_size: int = 20,
    type_filter: Optional[str] = None,
    menu_status: Optional[str] = None,
    is_published: Optional[bool] = None,
) -> Tuple[List[Product], int]:
    """Fetch paginated products, optionally filtered by type or menu status."""
    query = select(Product).options(selectinload(Product.category), selectinload(Product.batches))
    
    if type_filter:
        query = query.where(Product.product_type == type_filter)

    if menu_status:
        query = query.where(Product.menu_status == menu_status)

    if is_published is not None:
        query = query.where(Product.is_published == is_published)
        
    query = query.where(Product.is_active == True)
        
    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    offset = (page - 1) * page_size
    query = query.order_by(Product.name).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    products = list(result.scalars().all())
    
    return products, total


async def get_product_by_id(db: AsyncSession, product_id: str) -> Optional[Product]:
    """Fetch a single product by ID."""
    result = await db.execute(
        select(Product)
        .options(selectinload(Product.category))
        .where(Product.id == product_id)
    )
    return result.scalar_one_or_none()


async def get_product_by_sku(db: AsyncSession, sku: str) -> Optional[Product]:
    """Fetch a product by SKU."""
    result = await db.execute(select(Product).where(Product.sku == sku))
    return result.scalar_one_or_none()


async def create_product(db: AsyncSession, data: ProductCreate) -> Product:
    """Create a new product."""
    is_finished_good = data.product_type == ProductType.FINISHED_GOOD
    menu_status = MenuStatus.DRAFT.value if is_finished_good else MenuStatus.APPROVED.value
    is_published = False if is_finished_good else True
    product = Product(
        id=str(uuid.uuid4()),
        sku=data.sku,
        name=data.name,
        description=data.description,
        product_type=data.product_type.value,
        category_id=data.category_id,
        unit_of_measure=data.unit_of_measure,
        base_price=data.base_price,
        minimum_stock_level=data.minimum_stock_level,
        current_stock=0.0,
        average_cost=0.0,
        menu_status=menu_status,
        is_published=is_published,
    )
    db.add(product)
    await db.flush()
    await db.refresh(product)
    
    # Reload with category
    return await get_product_by_id(db, product.id)


async def submit_menu_for_approval(db: AsyncSession, product_id: str) -> Optional[Product]:
    product = await get_product_by_id(db, product_id)
    if product is None:
        return None

    if product.product_type != ProductType.FINISHED_GOOD.value:
        raise ValueError("Only finished goods require approval")

    if product.menu_status != MenuStatus.DRAFT.value:
        raise ValueError("Menu item is not in draft status")

    product.menu_status = MenuStatus.PENDING_APPROVAL.value
    product.is_published = False
    product.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(product)
    return product


async def approve_menu_item(
    db: AsyncSession,
    product_id: str,
    approver_id: str,
) -> Optional[Product]:
    product = await get_product_by_id(db, product_id)
    if product is None:
        return None

    if product.product_type != ProductType.FINISHED_GOOD.value:
        raise ValueError("Only finished goods can be approved")

    if product.menu_status != MenuStatus.PENDING_APPROVAL.value:
        raise ValueError("Menu item is not pending approval")

    product.menu_status = MenuStatus.APPROVED.value
    product.is_published = True
    product.approved_by = approver_id
    product.approved_at = datetime.utcnow()
    product.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(product)
    return product


async def update_product(db: AsyncSession, product_id: str, data: ProductUpdate) -> Optional[Product]:
    """Update product details."""
    product = await get_product_by_id(db, product_id)
    if not product:
        return None

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(product, field, value)

    product.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(product)
    return product


async def delete_product(db: AsyncSession, product_id: str) -> bool:
    """Soft delete a product by setting is_active to False."""
    product = await get_product_by_id(db, product_id)
    if not product:
        return False
        
    product.is_active = False
    # Append a timestamp to the SKU to free it up for new products
    product.sku = f"{product.sku}-del-{int(datetime.utcnow().timestamp())}"
    product.updated_at = datetime.utcnow()
    await db.flush()
    return True


# ─── Stock & FEFO Logic ──────────────────────────

async def receive_stock(db: AsyncSession, data: ReceiveStockRequest) -> StockBatch:
    """
    Receive new stock. Updates the product's current_stock and recalculates average_cost.
    """
    product = await get_product_by_id(db, data.product_id)
    if not product:
        raise ValueError("Product not found")

    # 1. Create the stock batch
    batch = StockBatch(
        id=str(uuid.uuid4()),
        product_id=product.id,
        batch_number=data.batch_number,
        initial_quantity=data.quantity,
        remaining_quantity=data.quantity,
        unit_cost=data.unit_cost,
        expiration_date=data.expiration_date
    )
    db.add(batch)

    # 2. Recalculate rolling average cost (Moving Average)
    old_total_value = product.current_stock * product.average_cost
    new_batch_value = data.quantity * data.unit_cost
    
    new_total_stock = product.current_stock + data.quantity
    
    if new_total_stock > 0:
        product.average_cost = (old_total_value + new_batch_value) / new_total_stock
    
    # 3. Update stock level
    product.current_stock = new_total_stock
    product.updated_at = datetime.utcnow()

    await db.flush()
    await db.refresh(batch)
    return batch
