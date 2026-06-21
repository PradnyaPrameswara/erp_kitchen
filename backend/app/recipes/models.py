"""
Recipes Module — SQLAlchemy Models
"""

import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, Float
from sqlalchemy.orm import relationship
from app.database import Base


class Recipe(Base):
    __tablename__ = "recipes"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    product_id = Column(String(36), ForeignKey("products.id"), nullable=False, unique=True)
    notes = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    items = relationship("RecipeItem", back_populates="recipe", cascade="all, delete-orphan")
    product = relationship("Product")

    @property
    def product_name(self) -> str | None:
        return self.product.name if self.product else None

    @property
    def total_cogs(self) -> float:
        total = 0.0
        for item in self.items:
            unit_cost = item.ingredient.average_cost if item.ingredient else 0.0
            total += item.quantity * unit_cost
        return total


class RecipeItem(Base):
    __tablename__ = "recipe_items"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    recipe_id = Column(String(36), ForeignKey("recipes.id"), nullable=False)
    ingredient_id = Column(String(36), ForeignKey("products.id"), nullable=False)
    quantity = Column(Float, nullable=False)
    unit_of_measure = Column(String(20), nullable=True)

    recipe = relationship("Recipe", back_populates="items")
    ingredient = relationship("Product")

    @property
    def ingredient_name(self) -> str | None:
        return self.ingredient.name if self.ingredient else None

    @property
    def unit_cost(self) -> float:
        return self.ingredient.average_cost if self.ingredient else 0.0
