"""
Sales Module — SQLAlchemy Models
Handles POS transactions and order items.
"""

import uuid
import enum
from datetime import datetime
from sqlalchemy import Column, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base


class OrderType(str, enum.Enum):
    DINE_IN = "DINE_IN"
    TAKEAWAY = "TAKEAWAY"


class OrderStatus(str, enum.Enum):
    IN_PROGRESS = "IN_PROGRESS"
    READY = "READY"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class SalesOrder(Base):
    """A customer's order ticket from the POS."""
    __tablename__ = "sales_orders"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    order_number = Column(String(50), unique=True, nullable=False, index=True)
    table_number = Column(String(20), nullable=True)
    order_name = Column(String(100), nullable=True)
    
    order_type = Column(String(20), nullable=False, default=OrderType.DINE_IN.value)
    status = Column(String(20), nullable=False, default=OrderStatus.IN_PROGRESS.value)
    
    total_amount = Column(Float, default=0.0, nullable=False)
    total_cogs = Column(Float, default=0.0, nullable=False) # For profit calculation
    
    user_id = Column(String(36), ForeignKey("users.id"), nullable=True) # Staff who took the order
    customer_id = Column(String(36), ForeignKey("customers.id"), nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    customer = relationship("Customer")

    @property
    def customer_name(self) -> str | None:
        return self.customer.full_name if self.customer else None


class OrderItem(Base):
    """Individual line items within a SalesOrder."""
    __tablename__ = "order_items"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    order_id = Column(String(36), ForeignKey("sales_orders.id"), nullable=False)
    product_id = Column(String(36), ForeignKey("products.id"), nullable=False)
    
    quantity = Column(Float, nullable=False)
    unit_price = Column(Float, nullable=False) # Selling price at time of order
    unit_cost = Column(Float, nullable=False)  # COGS at time of order
    
    subtotal = Column(Float, nullable=False)
    notes = Column(Text, nullable=True)

    order = relationship("SalesOrder", back_populates="items")
    product = relationship("Product")

    @property
    def product_name(self) -> str | None:
        return self.product.name if self.product else None
