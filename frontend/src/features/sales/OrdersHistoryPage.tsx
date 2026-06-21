import { useEffect, useState } from 'react';
import apiClient from '../../lib/apiClient';
import type { SalesOrder } from '../../types';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../stores/authStore';
import { UserRole } from '../../types';

export default function OrdersHistoryPage() {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const user = useAuthStore((state) => state.user);

  const fetchOrders = async () => {
    try {
      // Fetch recent 100 orders for history
      const res = await apiClient.get('/sales/orders', { params: { page_size: 100 } });
      setOrders(res.data.orders || []);
    } catch (error) {
      toast.error('Failed to load order history');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const cancelOrder = async (orderId: string) => {
    if (!window.confirm("Are you sure you want to cancel this order? This cannot be undone.")) return;
    try {
      await apiClient.patch(`/sales/orders/${orderId}/status`, { status: 'CANCELLED' });
      toast.success('Order cancelled successfully');
      fetchOrders();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to cancel order');
    }
  };

  const isManager = user?.role === UserRole.MANAGER || user?.role === UserRole.ADMIN;

  return (
    <div className="animate-fade-in" style={{ padding: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 600, color: 'var(--text-primary)' }}>Order History</h1>
          <p style={{ color: 'var(--text-secondary)' }}>View and manage past sales orders.</p>
        </div>
      </div>

      <div style={{ background: 'var(--card-bg)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading orders...</div>
        ) : orders.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>No orders found.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table" style={{ width: '100%', marginBottom: 0 }}>
              <thead>
                <tr>
                  <th>Order No.</th>
                  <th>Date</th>
                  <th>Order Name</th>
                  <th>Type</th>
                  <th>Table</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Total</th>
                  {isManager && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const date = new Date(order.created_at).toLocaleString();
                  return (
                    <tr key={order.id}>
                      <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{order.order_number}</td>
                      <td>{date}</td>
                      <td style={{ fontWeight: 500 }}>{order.order_name || '-'}</td>
                      <td>
                        <span style={{ 
                          padding: '4px 8px', 
                          borderRadius: '12px', 
                          fontSize: '12px', 
                          fontWeight: 500,
                          backgroundColor: order.order_type === 'DINE_IN' ? 'rgba(59, 130, 246, 0.1)' : 'rgba(168, 85, 247, 0.1)',
                          color: order.order_type === 'DINE_IN' ? '#3b82f6' : '#a855f7'
                        }}>
                          {order.order_type === 'DINE_IN' ? 'Dine In' : 'Takeaway'}
                        </span>
                      </td>
                      <td>{order.table_number || '-'}</td>
                      <td>{order.customer_name || 'Walk-in'}</td>
                      <td>
                        <span style={{
                          padding: '4px 8px',
                          borderRadius: '12px',
                          fontSize: '12px',
                          fontWeight: 500,
                          backgroundColor: 
                            order.status === 'COMPLETED' ? 'rgba(34, 197, 94, 0.1)' :
                            order.status === 'CANCELLED' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(234, 179, 8, 0.1)',
                          color:
                            order.status === 'COMPLETED' ? '#22c55e' :
                            order.status === 'CANCELLED' ? '#ef4444' : '#eab308'
                        }}>
                          {order.status}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600 }}>Rp {order.total_amount.toLocaleString('id-ID')}</td>
                      {isManager && (
                        <td style={{ textAlign: 'right' }}>
                          {order.status !== 'CANCELLED' && (
                            <button 
                              style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', cursor: 'pointer', fontWeight: 500 }}
                              onClick={() => cancelOrder(order.id)}
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
