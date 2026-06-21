"""
Recipes Module — API Router
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.auth.models import User, UserRole
from app.auth.dependencies import require_role, AdminOnlyDep, AdminOrManagerDep, StaffDep
from app.recipes.schemas import (
    RecipeCreate,
    RecipeUpdate,
    RecipeResponse,
    RecipeListResponse,
)
from app.recipes.service import (
    get_recipes,
    get_recipe_by_id,
    create_recipe,
    update_recipe,
    delete_recipe,
    calculate_recipe_cogs,
)

router = APIRouter(prefix="/recipes", tags=["Recipes & BOM"])



@router.get("", response_model=RecipeListResponse)
async def list_recipes(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    recipes, total = await get_recipes(db, page, page_size)
    return RecipeListResponse(
        recipes=[
            RecipeResponse.model_validate(r)
            for r in recipes
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=RecipeResponse, status_code=status.HTTP_201_CREATED)
async def create_new_recipe(
    data: RecipeCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    try:
        recipe = await create_recipe(db, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    return RecipeResponse.model_validate(recipe)


@router.get("/{recipe_id}", response_model=RecipeResponse)
async def get_recipe(
    recipe_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    recipe = await get_recipe_by_id(db, recipe_id)
    if recipe is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found")
    return RecipeResponse.model_validate(recipe)


@router.patch("/{recipe_id}", response_model=RecipeResponse)
async def update_existing_recipe(
    recipe_id: str,
    data: RecipeUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    try:
        recipe = await update_recipe(db, recipe_id, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    if recipe is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found")

    return RecipeResponse.model_validate(recipe)


@router.delete("/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_existing_recipe(
    recipe_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOnlyDep,
):
    success = await delete_recipe(db, recipe_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found")
