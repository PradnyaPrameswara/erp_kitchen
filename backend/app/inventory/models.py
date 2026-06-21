"""
Inventory Module — SQLAlchemy Models
Models for Product Categories, Products, and Stock Batches.
Compatible with SQLite (String UUIDs) and PostgreSQL.
"""

import uuid
import enum
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, Float, Text
from sqlalchemy.orm import relationship
from app.database import Base


class ProductType(str, enum.Enum):
    """Distinguishes between raw materials and sellable menu items."""
    RAW_MATERIAL = "RAW_MATERIAL"
    FINISHED_GOOD = "FINISHED_GOOD"


class MenuStatus(str, enum.Enum):
    """Approval status for menu items (finished goods)."""
    DRAFT = "DRAFT"
    PENDING_APPROVAL = "PENDING_APPROVAL"
    APPROVED = "APPROVED"


class ProductCategory(Base):
    """Categorization for products (e.g., 'Beverages', 'Meats')."""
    __tablename__ = "product_categories"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    products = relationship("Product", back_populates="category")

    def __repr__(self):
        return f"<ProductCategory {self.name}>"


class Product(Base):
    """
    Core item in the ERP. Can be a Raw Material (sugar, coffee beans)
    or a Finished Good (latte, burger) sold at the POS.
    """
    __tablename__ = "products"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    sku = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False, index=True)
    description = Column(Text, nullable=True)
    
    product_type = Column(String(20), nullable=False, default=ProductType.FINISHED_GOOD.value)
    
    category_id = Column(String(36), ForeignKey("product_categories.id"), nullable=True)
    
    unit_of_measure = Column(String(20), nullable=False) # e.g., 'kg', 'pcs', 'liter'
    
    # Pricing & Costs
    base_price = Column(Float, default=0.0, nullable=False) # Selling price in POS
    average_cost = Column(Float, default=0.0, nullable=False) # Rolling average cost (COGS)
    
    # Stock Status
    current_stock = Column(Float, default=0.0, nullable=False)
    minimum_stock_level = Column(Float, default=0.0, nullable=False) # For low-stock alerts
    is_active = Column(Boolean, default=True, nullable=False)

    # Menu Publishing (Finished Goods)
    menu_status = Column(String(20), nullable=False, default=MenuStatus.APPROVED.value)
    is_published = Column(Boolean, default=True, nullable=False)
    approved_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    category = relationship("ProductCategory", back_populates="products")
    batches = relationship("StockBatch", back_populates="product")

    def __repr__(self):
        return f"<Product {self.sku}: {self.name}>"


class StockBatch(Base):
    """
    Tracks specific deliveries/batches of a product to enable FEFO (First-Expired, First-Out).
    Crucial for perishable F&B raw materials.
    """
    __tablename__ = "stock_batches"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    product_id = Column(String(36), ForeignKey("products.id"), nullable=False)
    
    batch_number = Column(String(100), nullable=False, index=True)
    initial_quantity = Column(Float, nullable=False)
    remaining_quantity = Column(Float, nullable=False)
    
    unit_cost = Column(Float, nullable=False) # Cost per unit for this specific batch
    
    received_date = Column(DateTime, default=datetime.utcnow, nullable=False)
    expiration_date = Column(DateTime, nullable=True, index=True)

    product = relationship("Product", back_populates="batches")

    def __repr__(self):
        return f"<StockBatch {self.batch_number} - {self.remaining_quantity}>"
