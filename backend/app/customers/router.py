"""
Customers Module — API Router
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.auth.models import User, UserRole
from app.auth.dependencies import require_role, AdminOnlyDep, AdminOrManagerDep, StaffDep
from app.customers.schemas import (
    CustomerCreate,
    CustomerUpdate,
    CustomerResponse,
    CustomerListResponse,
)
from app.customers.service import (
    get_customers,
    get_customer_by_id,
    get_customer_by_email,
    create_customer,
    update_customer,
    deactivate_customer,
)

router = APIRouter(prefix="/customers", tags=["Customers"])

StaffDep = Annotated[User, Depends(require_role(UserRole.STAFF, UserRole.ADMIN, UserRole.MANAGER))]


@router.get("/", response_model=CustomerListResponse)
async def list_customers(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: StaffDep,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    include_inactive: bool = Query(False),
):
    customers, total = await get_customers(db, page, page_size, include_inactive)
    return CustomerListResponse(
        customers=[CustomerResponse.model_validate(c) for c in customers],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("/", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
async def create_new_customer(
    data: CustomerCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: StaffDep,
):
    if data.email:
        existing = await get_customer_by_email(db, data.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Customer email already exists",
            )

    customer = await create_customer(db, data)
    return CustomerResponse.model_validate(customer)


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(
    customer_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: StaffDep,
):
    customer = await get_customer_by_id(db, customer_id)
    if customer is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    return CustomerResponse.model_validate(customer)


@router.patch("/{customer_id}", response_model=CustomerResponse)
async def update_existing_customer(
    customer_id: str,
    data: CustomerUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: StaffDep,
):
    customer = await update_customer(db, customer_id, data)
    if customer is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    return CustomerResponse.model_validate(customer)


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
async def deactivate_existing_customer(
    customer_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: AdminOrManagerDep,
):
    success = await deactivate_customer(db, customer_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
