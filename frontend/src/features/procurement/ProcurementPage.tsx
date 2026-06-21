/**
 * F&B ERP System — Procurement Page
 */

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../stores/authStore';
import type { Product, Supplier, PurchaseOrder } from '../../types';
import { UserRole } from '../../types';
import ReceivePoModal from './ReceivePoModal';
import './ProcurementPage.css';

interface PurchaseOrderItemDraft {
  product_id: string;
  quantity: number;
  unit_cost: number;
}

export default function ProcurementPage() {
  const { user } = useAuthStore();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedPo, setExpandedPo] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'orders' | 'suppliers' | 'new-po'>('orders');
  const [receivingOrder, setReceivingOrder] = useState<PurchaseOrder | null>(null);

  const [supplierForm, setSupplierForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
  });

  const [poForm, setPoForm] = useState({
    supplier_id: '',
    items: [{ product_id: '', quantity: 1, unit_cost: 0 }],
  });

  const isManager = user?.role === UserRole.MANAGER;

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [supplierRes, productRes, poRes] = await Promise.all([
        apiClient.get('/procurement/suppliers'),
        apiClient.get('/inventory/products', { params: { page_size: 100, type: 'RAW_MATERIAL' } }),
        apiClient.get('/procurement/purchase-orders', { params: { page_size: 100 } }),
      ]);
      setSuppliers(supplierRes.data ?? []);
      setProducts(productRes.data.products ?? []);
      setOrders(poRes.data.purchase_orders ?? []);
    } catch {
      toast.error('Failed to load procurement data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const updateSupplierForm = (field: string, value: string) => {
    setSupplierForm((prev) => ({ ...prev, [field]: value }));
  };

  const updatePoItem = (index: number, field: keyof PurchaseOrderItemDraft, value: string) => {
    setPoForm((prev) => {
      const items = prev.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: field === 'product_id' ? value : Number(value),
            }
          : item
      );
      return { ...prev, items };
    });
  };

  const addPoItem = () => {
    setPoForm((prev) => ({
      ...prev,
      items: [...prev.items, { product_id: '', quantity: 1, unit_cost: 0 }],
    }));
  };

  const removePoItem = (index: number) => {
    setPoForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const createSupplier = async () => {
    if (!supplierForm.name.trim()) {
      toast.error('Supplier name is required');
      return;
    }
    try {
      await apiClient.post('/procurement/suppliers', supplierForm);
      toast.success('Supplier created');
      setSupplierForm({ name: '', email: '', phone: '', address: '' });
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to create supplier');
    }
  };

  const createPurchaseOrder = async () => {
    if (!poForm.supplier_id) {
      toast.error('Select a supplier');
      return;
    }
    if (!poForm.items.length || poForm.items.some((item) => !item.product_id)) {
      toast.error('Select products for all items');
      return;
    }
    try {
      await apiClient.post('/procurement/purchase-orders', poForm);
      toast.success('Purchase order created');
      setPoForm({ supplier_id: '', items: [{ product_id: '', quantity: 1, unit_cost: 0 }] });
      setActiveTab('orders');
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to create purchase order');
    }
  };

  const approvePurchaseOrder = async (orderId: string) => {
    try {
      await apiClient.post(`/procurement/purchase-orders/${orderId}/approve`);
      toast.success('Purchase order approved');
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to approve purchase order');
    }
  };

  const cancelPurchaseOrder = async (orderId: string) => {
    try {
      await apiClient.patch(`/procurement/purchase-orders/${orderId}/status`, {
        status: 'CANCELLED',
      });
      toast.success('Purchase order cancelled');
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to cancel purchase order');
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'PENDING_APPROVAL':
        return '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>';
      case 'APPROVED':
        return '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>';
      case 'RECEIVED':
        return '<polyline points="20 6 9 17 4 12"/>';
      case 'CANCELLED':
        return '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>';
      default:
        return '<circle cx="12" cy="12" r="10"/>';
    }
  };

  const pendingCount = orders.filter((o) => o.status === 'PENDING_APPROVAL').length;
  const approvedCount = orders.filter((o) => o.status === 'APPROVED').length;

  const poTotal = poForm.items.reduce((acc, item) => acc + item.quantity * item.unit_cost, 0);

  return (
    <div className="procurement-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Procurement</h1>
          <p className="page-subtitle">Manage suppliers and purchase orders.</p>
        </div>
        <div className="proc-header-actions">
          <button className="btn-secondary" onClick={fetchData}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10" />
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      <div className="proc-stats-bar">
        <div className="proc-stat">
          <span className="proc-stat-value">{suppliers.length}</span>
          <span className="proc-stat-label">Suppliers</span>
        </div>
        <div className="proc-stat">
          <span className="proc-stat-value">{orders.length}</span>
          <span className="proc-stat-label">Total POs</span>
        </div>
        <div className="proc-stat proc-stat--warning">
          <span className="proc-stat-value">{pendingCount}</span>
          <span className="proc-stat-label">Pending Approval</span>
        </div>
        <div className="proc-stat proc-stat--info">
          <span className="proc-stat-value">{approvedCount}</span>
          <span className="proc-stat-label">Ready to Receive</span>
        </div>
      </div>

      <div className="proc-tabs">
        <button
          className={`proc-tab ${activeTab === 'orders' ? 'proc-tab--active' : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
          Purchase Orders
          {orders.length > 0 && <span className="proc-tab-badge">{orders.length}</span>}
        </button>
        <button
          className={`proc-tab ${activeTab === 'suppliers' ? 'proc-tab--active' : ''}`}
          onClick={() => setActiveTab('suppliers')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
          </svg>
          Suppliers
          {suppliers.length > 0 && <span className="proc-tab-badge">{suppliers.length}</span>}
        </button>
        <button
          className={`proc-tab ${activeTab === 'new-po' ? 'proc-tab--active' : ''}`}
          onClick={() => setActiveTab('new-po')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          New Purchase Order
        </button>
      </div>

      {isLoading ? (
        <div className="proc-loading">
          <div className="proc-loading-spinner" />
          <span>Loading procurement data...</span>
        </div>
      ) : (
        <>
          {activeTab === 'orders' && (
            <section className="procurement-panel animate-fade-in">
              <div className="panel-header">
                <h2>Purchase Orders</h2>
              </div>
              {orders.length === 0 ? (
                <div className="proc-empty-state">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  <h3>No purchase orders yet</h3>
                  <p>Create your first purchase order to get started.</p>
                  <button className="btn-primary" onClick={() => setActiveTab('new-po')}>
                    Create Purchase Order
                  </button>
                </div>
              ) : (
                <div className="po-list">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className={`po-card ${expandedPo === order.id ? 'po-card--expanded' : ''}`}
                    >
                      <div
                        className="po-card-header"
                        onClick={() => setExpandedPo(expandedPo === order.id ? null : order.id)}
                      >
                        <div className="po-card-left">
                          <div className="po-card-icon">
                            <svg
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              dangerouslySetInnerHTML={{ __html: getStatusIcon(order.status) }}
                            />
                          </div>
                          <div>
                            <h3 className="po-number">{order.po_number}</h3>
                            <p className="po-supplier">
                              {order.supplier_name || 'Unknown Supplier'}
                              <span className="po-date">
                                {' · '}
                                {new Date(order.created_at).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </span>
                            </p>
                          </div>
                        </div>
                        <div className="po-card-right">
                          <span className={`status-pill status-${order.status.toLowerCase()}`}>
                            {order.status.replaceAll('_', ' ')}
                          </span>
                          <span className="po-amount">Rp {order.total_amount.toLocaleString('id-ID')}</span>
                          <svg
                            className={`po-expand-icon ${expandedPo === order.id ? 'po-expand-icon--open' : ''}`}
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        </div>
                      </div>

                      {expandedPo === order.id && (
                        <div className="po-card-body animate-fade-in">
                          <div className="po-items-table">
                            <div className="po-items-header">
                              <span>Product</span>
                              <span>Qty</span>
                              <span>Unit Cost</span>
                              <span>Subtotal</span>
                            </div>
                            {order.items.map((item) => (
                              <div key={item.id} className="po-items-row">
                                <span className="po-item-name">{item.product_name || item.product_id}</span>
                                <span>{item.quantity}</span>
                                <span>Rp {item.unit_cost.toLocaleString('id-ID')}</span>
                                <span className="po-item-subtotal">
                                  Rp {item.subtotal.toLocaleString('id-ID')}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="po-card-actions">
                            {order.status === 'PENDING_APPROVAL' && isManager && (
                              <button
                                className="btn-approve"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  approvePurchaseOrder(order.id);
                                }}
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                                Approve
                              </button>
                            )}
                            {order.status === 'APPROVED' && (
                              <button
                                className="btn-receive"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReceivingOrder(order);
                                }}
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                                  <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                                  <line x1="12" y1="22.08" x2="12" y2="12" />
                                </svg>
                                Receive Stock
                              </button>
                            )}
                            {order.status !== 'RECEIVED' && order.status !== 'CANCELLED' && (
                              <button
                                className="btn-cancel"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  cancelPurchaseOrder(order.id);
                                }}
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'suppliers' && (
            <section className="procurement-panel animate-fade-in">
              <div className="panel-header">
                <h2>Suppliers</h2>
              </div>
              <div className="supplier-form-grid">
                <div className="form-field">
                  <label className="form-label">Supplier Name *</label>
                  <input
                    className="proc-input"
                    placeholder="e.g. PT Sumber Makmur"
                    value={supplierForm.name}
                    onChange={(event) => updateSupplierForm('name', event.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Email</label>
                  <input
                    className="proc-input"
                    placeholder="supplier@email.com"
                    type="email"
                    value={supplierForm.email}
                    onChange={(event) => updateSupplierForm('email', event.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Phone</label>
                  <input
                    className="proc-input"
                    placeholder="+62 xxx xxx xxxx"
                    value={supplierForm.phone}
                    onChange={(event) => updateSupplierForm('phone', event.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Address</label>
                  <input
                    className="proc-input"
                    placeholder="Full address"
                    value={supplierForm.address}
                    onChange={(event) => updateSupplierForm('address', event.target.value)}
                  />
                </div>
                <div className="form-field form-field--action">
                  <button className="btn-primary" onClick={createSupplier}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    Add Supplier
                  </button>
                </div>
              </div>

              {suppliers.length === 0 ? (
                <div className="proc-empty-state proc-empty-state--small">
                  <p>No suppliers yet. Add your first supplier above.</p>
                </div>
              ) : (
                <div className="supplier-cards">
                  {suppliers.map((supplier) => (
                    <div key={supplier.id} className="supplier-card">
                      <div className="supplier-card-avatar">
                        {supplier.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="supplier-card-info">
                        <span className="supplier-card-name">{supplier.name}</span>
                        <span className="supplier-card-detail">
                          {supplier.email || 'No email'}
                          {supplier.phone ? ` · ${supplier.phone}` : ''}
                        </span>
                      </div>
                      <span className={`supplier-status ${supplier.is_active ? 'supplier-status--active' : 'supplier-status--inactive'}`}>
                        {supplier.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'new-po' && (
            <section className="procurement-panel animate-fade-in">
              <div className="panel-header">
                <h2>New Purchase Order</h2>
              </div>
              <div className="new-po-form">
                <div className="form-field">
                  <label className="form-label">Supplier *</label>
                  <select
                    className="proc-input"
                    value={poForm.supplier_id}
                    onChange={(event) =>
                      setPoForm((prev) => ({ ...prev, supplier_id: event.target.value }))
                    }
                  >
                    <option value="">Select supplier</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="po-items-section">
                  <div className="po-items-section-header">
                    <h3>Order Items</h3>
                    <button className="btn-secondary btn-sm" onClick={addPoItem}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      Add Item
                    </button>
                  </div>

                  <div className="po-draft-items">
                    <div className="po-draft-header">
                      <span>Product</span>
                      <span>Quantity</span>
                      <span>Unit Cost (Rp)</span>
                      <span>Subtotal</span>
                      <span></span>
                    </div>
                    {poForm.items.map((item, index) => (
                      <div key={`po-item-${index}`} className="po-draft-row">
                        <select
                          className="proc-input"
                          value={item.product_id}
                          onChange={(event) =>
                            updatePoItem(index, 'product_id', event.target.value)
                          }
                        >
                          <option value="">Select product</option>
                          {products.map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.name}
                            </option>
                          ))}
                        </select>
                        <input
                          className="proc-input"
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(event) =>
                            updatePoItem(index, 'quantity', event.target.value)
                          }
                        />
                        <input
                          className="proc-input"
                          type="number"
                          min={0}
                          value={item.unit_cost}
                          onChange={(event) =>
                            updatePoItem(index, 'unit_cost', event.target.value)
                          }
                        />
                        <span className="po-draft-subtotal">
                          Rp {(item.quantity * item.unit_cost).toLocaleString('id-ID')}
                        </span>
                        <button
                          className="btn-ghost btn-remove"
                          onClick={() => removePoItem(index)}
                          disabled={poForm.items.length <= 1}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="po-form-footer">
                  <div className="po-total-line">
                    <span>Total Amount:</span>
                    <span className="po-total-value">Rp {poTotal.toLocaleString('id-ID')}</span>
                  </div>
                  <button className="btn-primary" onClick={createPurchaseOrder}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Create Purchase Order
                  </button>
                </div>
              </div>
            </section>
          )}
        </>
      )}

      {receivingOrder && (
        <ReceivePoModal
          order={receivingOrder}
          onClose={() => setReceivingOrder(null)}
          onSuccess={() => {
            setReceivingOrder(null);
            fetchData();
          }}
        />
      )}
    </div>
  );
}
