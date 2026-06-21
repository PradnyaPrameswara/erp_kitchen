/**
 * F&B ERP System — Dashboard Home Page
 * Data-driven overview using live KPI metrics.
 */

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../stores/authStore';
import apiClient from '../../lib/apiClient';
import type { DashboardSummary } from '../../types';
import './DashboardHome.css';

const iconMap = {
  revenue: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  orders: '<rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  cogs: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  stock: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  customers: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  kitchen: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
};

const formatCurrency = (value: number) => `Rp ${value.toLocaleString('id-ID')}`;

export default function DashboardHome() {
  const { user } = useAuthStore();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchSummary = async () => {
    try {
      if (!summary) setIsLoading(true); // Only show global loading on first fetch
      const res = await apiClient.get('/dashboard/summary');
      setSummary(res.data);
    } catch {
      toast.error('Failed to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
    const interval = setInterval(fetchSummary, 10000); // Poll every 10 seconds
    return () => clearInterval(interval);
  }, []);

  const kpiCards = useMemo(() => {
    const kpis = summary?.kpis;
    return [
      {
        title: "Today's Revenue",
        value: kpis ? formatCurrency(kpis.revenue_today) : 'Rp 0',
        caption: 'Today',
        icon: iconMap.revenue,
        color: 'blue',
      },
      {
        title: 'Orders Today',
        value: kpis ? String(kpis.orders_today) : '0',
        caption: 'Today',
        icon: iconMap.orders,
        color: 'purple',
      },
      {
        title: 'COGS Ratio',
        value: kpis ? `${(kpis.cogs_ratio * 100).toFixed(1)}%` : '0%',
        caption: 'Today',
        icon: iconMap.cogs,
        color: 'teal',
      },
      {
        title: 'Low Stock Alerts',
        value: kpis ? String(kpis.low_stock_alerts) : '0',
        caption: 'Active',
        icon: iconMap.stock,
        color: 'amber',
      },
      {
        title: 'Active Customers',
        value: kpis ? String(kpis.active_customers) : '0',
        caption: 'Active',
        icon: iconMap.customers,
        color: 'rose',
      },
      {
        title: 'Avg Kitchen Time',
        value: kpis?.avg_kitchen_time_minutes
          ? `${kpis.avg_kitchen_time_minutes.toFixed(1)} min`
          : 'N/A',
        caption: 'Today',
        icon: iconMap.kitchen,
        color: 'blue',
      },
    ];
  }, [summary]);

  const topItems = summary?.top_items ?? [];
  const recentOrders = summary?.recent_orders ?? [];

  const getStatusClass = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'status-badge status-badge--success';
      case 'IN_PROGRESS':
        return 'status-badge status-badge--warning';
      case 'READY':
        return 'status-badge status-badge--info';
      default:
        return 'status-badge';
    }
  };

  return (
    <div className="dashboard-home">
      <div className="welcome-section animate-fade-in">
        <div>
          <h1 className="welcome-title">
            Welcome back, <span className="welcome-name">{user?.full_name || 'Team'}</span>
          </h1>
          <p className="welcome-subtitle">Here's what's happening with your restaurant today.</p>
        </div>
        <div className="welcome-date">
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </div>
      </div>

      <div className="kpi-grid">
        {kpiCards.map((card, index) => (
          <div
            key={card.title}
            className={`kpi-card kpi-card--${card.color} animate-fade-in-up`}
            style={{ animationDelay: `${index * 60}ms` }}
          >
            <div className="kpi-card-header">
              <span className="kpi-card-title">{card.title}</span>
              <div className={`kpi-card-icon kpi-card-icon--${card.color}`}>
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  dangerouslySetInnerHTML={{ __html: card.icon }}
                />
              </div>
            </div>
            <div className="kpi-card-value">{card.value}</div>
            <div className="kpi-card-change kpi-card-change--positive">
              {card.caption}
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-card animate-fade-in-up" style={{ animationDelay: '200ms' }}>
          <div className="card-header">
            <h3 className="card-title">Top Selling Items</h3>
            <span className="card-subtitle">Today</span>
          </div>
          {isLoading ? (
            <div className="loading-state">Loading items...</div>
          ) : topItems.length === 0 ? (
            <div className="empty-state">No sales data yet.</div>
          ) : (
            <div className="top-menu-list">
              {topItems.map((item, index) => (
                <div key={item.name} className="top-menu-item">
                  <div className="top-menu-rank">#{index + 1}</div>
                  <div className="top-menu-info">
                    <span className="top-menu-name">{item.name}</span>
                    <span className="top-menu-orders">{item.orders} orders</span>
                  </div>
                  <span className="top-menu-revenue">Rp {item.revenue.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="dashboard-card animate-fade-in-up" style={{ animationDelay: '300ms' }}>
          <div className="card-header">
            <h3 className="card-title">Recent Orders</h3>
            <span className="card-subtitle">Last 5 orders</span>
          </div>
          {isLoading ? (
            <div className="loading-state">Loading orders...</div>
          ) : recentOrders.length === 0 ? (
            <div className="empty-state">No recent orders.</div>
          ) : (
            <div className="orders-table">
              <div className="orders-table-header">
                <span>Order ID</span>
                <span>Table</span>
                <span>Items</span>
                <span>Total</span>
                <span>Status</span>
              </div>
              {recentOrders.map((order) => (
                <div key={order.order_number} className="orders-table-row">
                  <span className="order-id">{order.order_number}</span>
                  <span>{order.table_number || 'Takeaway'}</span>
                  <span>{order.items}</span>
                  <span className="order-total">Rp {order.total.toLocaleString()}</span>
                  <span className={getStatusClass(order.status)}>
                    {order.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
