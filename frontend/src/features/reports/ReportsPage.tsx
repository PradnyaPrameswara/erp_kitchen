/**
 * F&B ERP System — Reports Page
 */

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import type { DashboardSummary } from '../../types';
import './ReportsPage.css';

export default function ReportsPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchSummary = async () => {
    try {
      setIsLoading(true);
      const res = await apiClient.get('/dashboard/summary');
      setSummary(res.data);
    } catch {
      toast.error('Failed to load reports');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const kpis = summary?.kpis;

  return (
    <div className="reports-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <p className="page-subtitle">Live performance overview from today.</p>
        </div>
        <button className="btn-secondary" onClick={fetchSummary}>
          Refresh
        </button>
      </div>

      {isLoading || !kpis ? (
        <div className="panel-empty">Loading report data...</div>
      ) : (
        <div className="reports-grid">
          <div className="report-card">
            <span>Revenue Today</span>
            <strong>Rp {kpis.revenue_today.toLocaleString()}</strong>
          </div>
          <div className="report-card">
            <span>Orders Today</span>
            <strong>{kpis.orders_today}</strong>
          </div>
          <div className="report-card">
            <span>COGS Ratio</span>
            <strong>{(kpis.cogs_ratio * 100).toFixed(1)}%</strong>
          </div>
          <div className="report-card">
            <span>Low Stock Alerts</span>
            <strong>{kpis.low_stock_alerts}</strong>
          </div>
          <div className="report-card">
            <span>Active Customers</span>
            <strong>{kpis.active_customers}</strong>
          </div>
        </div>
      )}

      <div className="reports-grid">
        <section className="reports-panel">
          <h2>Top Selling Items</h2>
          {summary?.top_items?.length ? (
            <ul className="report-list">
              {summary.top_items.map((item) => (
                <li key={item.name}>
                  <span>{item.name}</span>
                  <span>{item.orders} orders</span>
                  <span>Rp {item.revenue.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="panel-empty">No sales data yet.</div>
          )}
        </section>

        <section className="reports-panel">
          <h2>Recent Orders</h2>
          {summary?.recent_orders?.length ? (
            <ul className="report-list">
              {summary.recent_orders.map((order) => (
                <li key={order.order_number}>
                  <span>{order.order_number}</span>
                  <span>{order.items} items</span>
                  <span>Rp {order.total.toLocaleString()}</span>
                  <span>{order.status.replace('_', ' ')}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="panel-empty">No recent orders.</div>
          )}
        </section>
      </div>
    </div>
  );
}
