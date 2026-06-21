/**
 * F&B ERP System — Kitchen Display System (KDS)
 * Track and update order progress in real time.
 */

import { useEffect, useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import type { SalesOrder } from '../../types';
import './KitchenPage.css';

// Helper to format elapsed time
const formatElapsedTime = (createdAt: string, now: Date) => {
  const createdDate = new Date(createdAt);
  const diffMs = now.getTime() - createdDate.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  
  if (diffMins < 1) return 'Just now';
  if (diffMins >= 60) {
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `${hours}h ${mins}m`;
  }
  return `${diffMins}m`;
};

export default function KitchenPage() {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [now, setNow] = useState(new Date());

  const fetchOrders = async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const res = await apiClient.get(
        '/sales/orders?status=IN_PROGRESS&status=READY&page_size=100'
      );
      setOrders(res.data.orders ?? []);
    } catch {
      if (!silent) toast.error('Failed to load kitchen orders');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();

    // Auto-refresh orders every 10 seconds
    const interval = setInterval(() => {
      fetchOrders(true);
    }, 10000);

    // Update timers every minute
    const timerInterval = setInterval(() => {
      setNow(new Date());
    }, 60000);

    return () => {
      clearInterval(interval);
      clearInterval(timerInterval);
    };
  }, []);

  const updateStatus = async (orderId: string, status: string) => {
    try {
      await apiClient.patch(`/sales/orders/${orderId}/status`, { status });
      // Optimistic update
      if (status === 'COMPLETED') {
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
      } else {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status } : o))
        );
      }
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update status');
      fetchOrders(true); // revert if failed
    }
  };

  const inProgressOrders = useMemo(
    () => orders.filter((o) => o.status === 'IN_PROGRESS'),
    [orders]
  );
  
  const readyOrders = useMemo(
    () => orders.filter((o) => o.status === 'READY'),
    [orders]
  );

  const renderTicket = (order: SalesOrder) => {
    const createdDate = new Date(order.created_at);
    const diffMins = Math.floor((now.getTime() - createdDate.getTime()) / 60000);
    // Ticket turns warning color after 15 mins, danger after 30 mins
    const timerClass = diffMins >= 30 ? 'timer-danger' : diffMins >= 15 ? 'timer-warning' : 'timer-normal';

    return (
      <div key={order.id} className="kds-ticket animate-fade-in-scale">
        <div className={`kds-ticket-header ${order.status === 'READY' ? 'header-ready' : ''}`}>
          <div className="kds-ticket-title">
            <h3>{order.order_number}</h3>
            <span className="kds-table-badge">
              {order.table_number ? `Table ${order.table_number}` : 'Takeaway'}
            </span>
          </div>
          <div className={`kds-timer ${timerClass}`}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            {formatElapsedTime(order.created_at, now)}
          </div>
        </div>

        <ul className="kds-items">
          {order.items.map((item) => (
            <li key={item.id} className="kds-item">
              <div className="kds-item-qty">{item.quantity}x</div>
              <div className="kds-item-details">
                <span className="kds-item-name">{item.product_name || 'Menu Item'}</span>
                {item.notes && <span className="kds-item-notes">Note: {item.notes}</span>}
              </div>
            </li>
          ))}
        </ul>

        <div className="kds-ticket-footer">
          {order.status === 'IN_PROGRESS' ? (
            <button
              className="kds-btn kds-btn-ready"
              onClick={() => updateStatus(order.id, 'READY')}
            >
              Mark Ready to Serve
            </button>
          ) : (
            <button
              className="kds-btn kds-btn-complete"
              onClick={() => updateStatus(order.id, 'COMPLETED')}
            >
              Complete (Picked Up)
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="kds-page animate-fade-in">
      <div className="kds-navbar">
        <div>
          <h1 className="kds-title">Kitchen Display System</h1>
          <p className="kds-subtitle">Live auto-updating view of kitchen tickets.</p>
        </div>
        <div className="kds-nav-actions">
          <div className="kds-live-indicator">
            <span className="pulse-dot"></span> Live
          </div>
          <button className="btn-secondary" onClick={() => fetchOrders()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      <div className="kds-board">
        {/* IN PROGRESS COLUMN */}
        <div className="kds-column">
          <div className="kds-column-header">
            <h2>Preparing</h2>
            <span className="kds-count">{inProgressOrders.length}</span>
          </div>
          
          <div className="kds-column-content">
            {isLoading && inProgressOrders.length === 0 ? (
              <div className="kds-empty">Loading tickets...</div>
            ) : inProgressOrders.length === 0 ? (
              <div className="kds-empty">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                </svg>
                <p>No active orders preparing.</p>
              </div>
            ) : (
              inProgressOrders.map(renderTicket)
            )}
          </div>
        </div>

        {/* READY TO SERVE COLUMN */}
        <div className="kds-column kds-column-alt">
          <div className="kds-column-header">
            <h2>Ready to Serve</h2>
            <span className="kds-count kds-count-success">{readyOrders.length}</span>
          </div>
          
          <div className="kds-column-content">
            {isLoading && readyOrders.length === 0 ? (
              <div className="kds-empty">Loading tickets...</div>
            ) : readyOrders.length === 0 ? (
              <div className="kds-empty">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <p>No orders waiting for pickup.</p>
              </div>
            ) : (
              readyOrders.map(renderTicket)
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
