"""
Dashboard Module — Pydantic Schemas
"""

from typing import List, Optional
from pydantic import BaseModel


class DashboardKpiResponse(BaseModel):
    revenue_today: float
    orders_today: int
    cogs_ratio: float
    low_stock_alerts: int
    active_customers: int
    avg_kitchen_time_minutes: Optional[float]


class DashboardTopItem(BaseModel):
    name: str
    orders: float
    revenue: float


class DashboardRecentOrder(BaseModel):
    order_number: str
    table_number: Optional[str]
    items: int
    total: float
    status: str


class DashboardSummaryResponse(BaseModel):
    kpis: DashboardKpiResponse
    top_items: List[DashboardTopItem]
    recent_orders: List[DashboardRecentOrder]


class NotificationItem(BaseModel):
    id: str
    type: str  # "low_stock" | "pending_po" | "received_po"
    title: str
    message: str
    severity: str  # "warning" | "info" | "success"
    entity_id: Optional[str] = None
    created_at: str


class NotificationsResponse(BaseModel):
    notifications: List[NotificationItem]
    total_count: int
