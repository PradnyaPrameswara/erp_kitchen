"""
Recipes Module — Business Logic Service
"""

import uuid
from datetime import datetime, timezone
from typing import Optional, Tuple, List

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.recipes.models import Recipe, RecipeItem
from app.recipes.schemas import RecipeCreate, RecipeUpdate
from app.inventory.models import Product, ProductType


async def get_recipe_by_id(db: AsyncSession, recipe_id: str) -> Optional[Recipe]:
    result = await db.execute(
        select(Recipe)
        .options(
            selectinload(Recipe.items).selectinload(RecipeItem.ingredient),
            selectinload(Recipe.product)
        )
        .where(Recipe.id == recipe_id)
    )
    return result.scalar_one_or_none()


async def get_recipe_by_product_id(db: AsyncSession, product_id: str) -> Optional[Recipe]:
    result = await db.execute(
        select(Recipe)
        .options(
            selectinload(Recipe.items).selectinload(RecipeItem.ingredient),
            selectinload(Recipe.product)
        )
        .where(Recipe.product_id == product_id)
    )
    return result.scalar_one_or_none()


async def get_recipes(
    db: AsyncSession,
    page: int = 1,
    page_size: int = 20,
) -> Tuple[List[Recipe], int]:
    query = select(Recipe).options(
        selectinload(Recipe.items).selectinload(RecipeItem.ingredient),
        selectinload(Recipe.product),
    )

    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    offset = (page - 1) * page_size
    query = query.order_by(Recipe.created_at.desc()).offset(offset).limit(page_size)
    result = await db.execute(query)
    return list(result.scalars().all()), total


async def create_recipe(db: AsyncSession, data: RecipeCreate) -> Recipe:
    product = await db.execute(select(Product).where(Product.id == data.product_id))
    product = product.scalar_one_or_none()
    if product is None:
        raise ValueError("Product not found")
    if product.product_type != ProductType.FINISHED_GOOD.value:
        raise ValueError("Recipe can only be created for finished goods")

    existing = await get_recipe_by_product_id(db, data.product_id)
    if existing:
        raise ValueError("Recipe already exists for this product")

    recipe = Recipe(
        id=str(uuid.uuid4()),
        product_id=data.product_id,
        notes=data.notes,
    )

    for item in data.items:
        ingredient = await db.execute(select(Product).where(Product.id == item.ingredient_id))
        ingredient = ingredient.scalar_one_or_none()
        if ingredient is None:
            raise ValueError("Ingredient not found")
        if ingredient.product_type != ProductType.RAW_MATERIAL.value:
            raise ValueError("Ingredients must be raw materials")

        recipe_item = RecipeItem(
            id=str(uuid.uuid4()),
            ingredient_id=ingredient.id,
            quantity=item.quantity,
            unit_of_measure=item.unit_of_measure or ingredient.unit_of_measure,
        )
        recipe.items.append(recipe_item)

    db.add(recipe)
    await db.flush()
    await db.refresh(recipe)
    return await get_recipe_by_id(db, recipe.id)


async def update_recipe(
    db: AsyncSession,
    recipe_id: str,
    data: RecipeUpdate,
) -> Optional[Recipe]:
    recipe = await get_recipe_by_id(db, recipe_id)
    if recipe is None:
        return None

    if data.notes is not None:
        recipe.notes = data.notes

    if data.items is not None:
        recipe.items.clear()
        for item in data.items:
            ingredient = await db.execute(select(Product).where(Product.id == item.ingredient_id))
            ingredient = ingredient.scalar_one_or_none()
            if ingredient is None:
                raise ValueError("Ingredient not found")
            if ingredient.product_type != ProductType.RAW_MATERIAL.value:
                raise ValueError("Ingredients must be raw materials")

            recipe_item = RecipeItem(
                id=str(uuid.uuid4()),
                ingredient_id=ingredient.id,
                quantity=item.quantity,
                unit_of_measure=item.unit_of_measure or ingredient.unit_of_measure,
            )
            recipe.items.append(recipe_item)

    recipe.updated_at = datetime.utcnow()
    await db.flush()
    await db.refresh(recipe)
    return await get_recipe_by_id(db, recipe.id)


async def delete_recipe(db: AsyncSession, recipe_id: str) -> bool:
    recipe = await get_recipe_by_id(db, recipe_id)
    if recipe is None:
        return False
    await db.delete(recipe)
    return True


def calculate_recipe_cogs(recipe: Recipe) -> float:
    total = 0.0
    for item in recipe.items:
        unit_cost = item.ingredient.average_cost if item.ingredient else 0.0
        total += item.quantity * unit_cost
    return total
