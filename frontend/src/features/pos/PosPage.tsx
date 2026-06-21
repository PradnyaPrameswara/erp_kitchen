/**
 * F&B ERP System — POS Page
 * Create sales orders, manage the cart, and send tickets to the kitchen.
 */

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import type { Customer, Product } from '../../types';
import './PosPage.css';

interface CartItem {
  product: Product;
  quantity: number;
}

export default function PosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [tableNumber, setTableNumber] = useState('');
  const [orderName, setOrderName] = useState('');
  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKEAWAY'>('DINE_IN');
  const [customerId, setCustomerId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);

  const fetchData = async () => {
    try {
      if (products.length === 0) setIsLoading(true); // Only show global loading on first fetch
      const [productsRes, customersRes] = await Promise.all([
        apiClient.get('/inventory/menu', { params: { page_size: 100 } }),
        apiClient.get('/customers', { params: { page_size: 100 } }),
      ]);
      setProducts(productsRes.data.products ?? []);
      setCustomers(customersRes.data.customers ?? []);
    } catch {
      toast.error('Failed to load POS data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000); // Poll every 10 seconds
    return () => clearInterval(interval);
  }, []);

  const categories = useMemo(() => {
    const cats = new Set<string>();
    products.forEach((p) => {
      if (p.category?.name) cats.add(p.category.name);
    });
    return ['All', ...Array.from(cats)].sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(term) ||
        product.sku.toLowerCase().includes(term);
      const matchesCategory =
        activeCategory === 'All' || product.category?.name === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [products, search, activeCategory]);

  const addToCart = (product: Product) => {
    if (product.current_stock <= 0) {
      toast.error('Item is out of stock');
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.current_stock) {
          toast.error(`Only ${product.current_stock} in stock`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQuantity = (productId: string, quantity: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const qty = Math.max(1, Math.min(quantity, item.product.current_stock));
            if (quantity > item.product.current_stock) {
              toast.error(`Only ${item.product.current_stock} in stock`);
            }
            return { ...item, quantity: qty };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const totalAmount = cart.reduce(
    (total, item) => total + item.product.base_price * item.quantity,
    0
  );

  const handleSubmit = async () => {
    if (!cart.length) return;

    try {
      setIsSubmitting(true);
      await apiClient.post('/sales/orders', {
        order_type: orderType,
        order_name: orderName || null,
        table_number: orderType === 'DINE_IN' ? (tableNumber || null) : null,
        customer_id: customerId || null,
        items: cart.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
        })),
      });

      toast.success('Order successfully sent to kitchen!');
      setCart([]);
      setTableNumber('');
      setOrderName('');
      setCustomerId('');
      setShowCheckoutModal(false);
      // Refresh inventory stock
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to create order');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="pos-page animate-fade-in">
      <div className="pos-layout">
        
        {/* ─── Left Panel: Menu ────────────────────────── */}
        <div className="pos-menu-panel">
          <div className="pos-header">
            <h1 className="pos-title">Point of Sale</h1>
            <p className="pos-subtitle">Select items to add to the current order.</p>
          </div>

          <div className="pos-filters">
            <div className="pos-search">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                placeholder="Search menu items..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            
            <div className="pos-categories">
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`pos-category-pill ${activeCategory === cat ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="pos-loading">
              <div className="spinner"></div>
              <p>Loading menu...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="pos-empty-state">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
              </svg>
              <h3>No items found</h3>
              <p>Try adjusting your search or category filter.</p>
            </div>
          ) : (
            <div className="pos-grid">
              {filteredProducts.map((product) => {
                const isOutOfStock = product.current_stock <= 0;
                return (
                  <button
                    key={product.id}
                    className={`pos-card ${isOutOfStock ? 'out-of-stock' : ''}`}
                    onClick={() => addToCart(product)}
                    disabled={isOutOfStock}
                  >
                    <div className="pos-card-content">
                      <div className="pos-card-top">
                        <span className="pos-card-sku">{product.sku}</span>
                        {isOutOfStock && <span className="pos-card-badge">Out of Stock</span>}
                        {!isOutOfStock && product.current_stock < 10 && (
                          <span className="pos-card-badge warning">Only {product.current_stock} left</span>
                        )}
                      </div>
                      <h3 className="pos-card-title">{product.name}</h3>
                      <div className="pos-card-bottom">
                        <span className="pos-card-price">Rp {product.base_price.toLocaleString()}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ─── Right Panel: Cart ───────────────────────── */}
        <div className="pos-cart-panel">
          <div className="cart-header">
            <h2>Current Order</h2>
            {cart.length > 0 && <span className="cart-count">{cart.reduce((sum, item) => sum + item.quantity, 0)} items</span>}
          </div>

          <div className="cart-items">
            {cart.length === 0 ? (
              <div className="cart-empty">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
                <p>Your cart is empty.</p>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.product.id} className="cart-item animate-fade-in">
                  <div className="cart-item-info">
                    <h4>{item.product.name}</h4>
                    <span className="cart-item-price">Rp {item.product.base_price.toLocaleString()}</span>
                  </div>
                  <div className="cart-item-actions">
                    <div className="qty-controls">
                      <button onClick={() => updateQuantity(item.product.id, item.quantity - 1)}>-</button>
                      <span>{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.product.id, item.quantity + 1)}>+</button>
                    </div>
                    <span className="cart-item-subtotal">
                      Rp {(item.product.base_price * item.quantity).toLocaleString()}
                    </span>
                    <button className="btn-remove" onClick={() => removeItem(item.product.id)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="cart-footer">
            <div className="cart-total-row">
              <span>Total</span>
              <strong className="cart-total-amount">Rp {totalAmount.toLocaleString()}</strong>
            </div>
            <button
              className="btn-checkout"
              disabled={cart.length === 0}
              onClick={() => setShowCheckoutModal(true)}
            >
              Checkout
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* ─── Checkout Modal ────────────────────────────── */}
      {showCheckoutModal && (
        <div className="modal-overlay animate-fade-in">
          <div className="modal-content pos-modal animate-fade-in-scale">
            <div className="modal-header">
              <h2>Confirm Order</h2>
              <button className="btn-close" onClick={() => setShowCheckoutModal(false)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="checkout-fields">
                <div className="form-group">
                  <label>Order Type</label>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      className={`btn-secondary ${orderType === 'DINE_IN' ? 'active' : ''}`}
                      style={orderType === 'DINE_IN' ? { backgroundColor: 'var(--primary-color)', color: '#fff', borderColor: 'var(--primary-color)' } : {}}
                      onClick={() => setOrderType('DINE_IN')}
                    >
                      Dine In
                    </button>
                    <button
                      type="button"
                      className={`btn-secondary ${orderType === 'TAKEAWAY' ? 'active' : ''}`}
                      style={orderType === 'TAKEAWAY' ? { backgroundColor: 'var(--primary-color)', color: '#fff', borderColor: 'var(--primary-color)' } : {}}
                      onClick={() => setOrderType('TAKEAWAY')}
                    >
                      Takeaway
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label>Order Name (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. John Doe (Walk-in)"
                    value={orderName}
                    onChange={(e) => setOrderName(e.target.value)}
                  />
                </div>

                {orderType === 'DINE_IN' && (
                  <div className="form-group">
                    <label>Table Number</label>
                    <input
                      type="text"
                      placeholder="e.g. T-12 or Walk-in"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      autoFocus
                    />
                  </div>
                )}
                
                <div className="form-group">
                  <label>Customer (Optional)</label>
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                  >
                    <option value="">Walk-in Customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name} {c.tier ? `(${c.tier})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="checkout-summary">
                <div className="summary-row">
                  <span>Items Count:</span>
                  <span>{cart.reduce((sum, item) => sum + item.quantity, 0)}</span>
                </div>
                <div className="summary-row grand-total">
                  <span>Total Amount:</span>
                  <span>Rp {totalAmount.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowCheckoutModal(false)}>
                Back to Cart
              </button>
              <button
                className="btn-primary"
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Sending to Kitchen...' : 'Confirm & Send to Kitchen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
