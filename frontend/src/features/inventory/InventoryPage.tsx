/**
 * F&B ERP System — Inventory & Products Page
 * CRUD interface for products and stock.
 */

import { useState, useEffect } from 'react';
import apiClient from '../../lib/apiClient';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../stores/authStore';
import type { Product } from '../../types';
import './InventoryPage.css';

export default function InventoryPage() {
  const user = useAuthStore((state) => state.user);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState({
    sku: '',
    name: '',
    product_type: 'RAW_MATERIAL',
    unit_of_measure: 'kg',
    base_price: 0,
    minimum_stock_level: 0,
  });

  const fetchProducts = async () => {
    try {
      setIsLoading(true);
      const res = await apiClient.get('/inventory/products');
      setProducts(res.data.products);
    } catch (error) {
      toast.error("Failed to load inventory");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'number' ? Number(value) : value
    });
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/products', formData);
      toast.success("Product created successfully!");
      setIsPanelOpen(false);
      setFormData({
        sku: '', name: '', product_type: 'RAW_MATERIAL', unit_of_measure: 'kg', base_price: 0, minimum_stock_level: 0
      });
      fetchProducts();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || "Failed to create product");
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!window.confirm("Are you sure you want to delete this product?")) return;
    try {
      await apiClient.delete(`/inventory/products/${productId}`);
      toast.success("Product deleted successfully");
      fetchProducts();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || "Failed to delete product");
    }
  };

  const submitForApproval = async (productId: string) => {
    try {
      await apiClient.post(`/inventory/products/${productId}/submit-approval`);
      toast.success('Menu submitted for approval');
      fetchProducts();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to submit for approval');
    }
  };

  const approveMenu = async (productId: string) => {
    try {
      await apiClient.post(`/inventory/products/${productId}/approve`);
      toast.success('Menu approved successfully');
      fetchProducts();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to approve menu');
    }
  };

  const renderMenuStatus = (product: Product) => {
    if (product.product_type !== 'FINISHED_GOOD') {
      return null;
    }

    if (!product.menu_status) {
      return null;
    }

    const statusLabel = product.menu_status.replace('_', ' ');
    return (
      <div className="menu-status">
        <span className={`status-pill status-${product.menu_status.toLowerCase()}`}>
          {statusLabel}
        </span>
        {product.menu_status === 'DRAFT' && (
          <button className="btn-secondary" onClick={() => submitForApproval(product.id)}>
            Submit for Approval
          </button>
        )}
        {product.menu_status === 'PENDING_APPROVAL' && user?.role === 'MANAGER' && (
          <button className="btn-primary" onClick={() => approveMenu(product.id)}>
            Approve
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="inventory-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventory & Products</h1>
          <p className="page-subtitle">Manage your catalog, stock levels, and raw materials.</p>
        </div>
        <button className="btn-primary" onClick={() => setIsPanelOpen(true)}>
          + Add Product
        </button>
      </div>

      <div className="inventory-grid">
        {isLoading ? (
          <div className="loading-state">Loading inventory...</div>
        ) : products.length === 0 ? (
          <div className="empty-state">No products found in inventory.</div>
        ) : (
          products.map(product => (
            <div key={product.id} className="product-card">
              <div className="product-card-header">
                <span className={`product-type-badge ${product.product_type === 'RAW_MATERIAL' ? 'badge-raw' : 'badge-fg'}`}>
                  {product.product_type.replace('_', ' ')}
                </span>
                <span className="product-sku">{product.sku}</span>
                <button className="btn-icon text-danger" onClick={() => handleDeleteProduct(product.id)} title="Delete Product" style={{background: 'none', border: 'none', cursor: 'pointer', padding: '4px', marginLeft: 'auto'}}>
                  🗑️
                </button>
              </div>
              <h3 className="product-name">{product.name}</h3>
              {renderMenuStatus(product)}
              <div className="product-stats">
                <div className="stat-item">
                  <span className="stat-label">Stock</span>
                  <span className={`stat-value ${product.current_stock <= product.minimum_stock_level ? 'text-danger' : ''}`}>
                    {product.current_stock} {product.unit_of_measure}
                  </span>
                </div>
                {product.product_type === 'FINISHED_GOOD' && (
                  <div className="stat-item">
                    <span className="stat-label">Price</span>
                    <span className="stat-value text-success">
                      Rp {product.base_price.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
              {product.product_type === 'RAW_MATERIAL' && product.batches && product.batches.filter(b => b.remaining_quantity > 0).length > 0 && (
                <div className="product-batches">
                  <div className="batches-title">FEFO Stock Batches (Next to use)</div>
                  <div className="batches-list custom-scrollbar">
                    {product.batches
                      .filter(b => b.remaining_quantity > 0)
                      .sort((a, b) => {
                        if (!a.expiration_date) return 1;
                        if (!b.expiration_date) return -1;
                        return new Date(a.expiration_date).getTime() - new Date(b.expiration_date).getTime();
                      })
                      .map(batch => (
                      <div key={batch.id} className="batch-item">
                        <span className="batch-item-name" title={batch.batch_number}>
                          {batch.batch_number} ({batch.remaining_quantity} {product.unit_of_measure})
                        </span>
                        <span className={`batch-expiry ${batch.expiration_date && new Date(batch.expiration_date).getTime() < Date.now() + 7*24*60*60*1000 ? 'warning' : ''}`}>
                          {batch.expiration_date ? new Date(batch.expiration_date).toLocaleDateString() : 'No Exp'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Slide-out Panel for Creating Product */}
      {isPanelOpen && (
        <div className="slide-panel-overlay" onClick={() => setIsPanelOpen(false)}>
          <div className="slide-panel animate-slide-in-right" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h2>Add New Product</h2>
              <button className="btn-close" onClick={() => setIsPanelOpen(false)}>✕</button>
            </div>
            
            <form className="panel-form" onSubmit={handleCreateProduct}>
              
              <div className="form-group">
                <label>Type</label>
                <div className="type-toggle">
                  <label className={`toggle-btn ${formData.product_type === 'RAW_MATERIAL' ? 'active' : ''}`}>
                    <input type="radio" name="product_type" value="RAW_MATERIAL" checked={formData.product_type === 'RAW_MATERIAL'} onChange={handleInputChange} className="hidden-radio" />
                    Raw Material
                  </label>
                  <label className={`toggle-btn ${formData.product_type === 'FINISHED_GOOD' ? 'active' : ''}`}>
                    <input type="radio" name="product_type" value="FINISHED_GOOD" checked={formData.product_type === 'FINISHED_GOOD'} onChange={handleInputChange} className="hidden-radio" />
                    Menu Item
                  </label>
                </div>
              </div>

              <div className="form-group">
                <label>SKU (Stock Keeping Unit)</label>
                <input required type="text" name="sku" value={formData.sku} onChange={handleInputChange} placeholder="RAW-001" />
              </div>

              <div className="form-group">
                <label>Product Name</label>
                <input required type="text" name="name" value={formData.name} onChange={handleInputChange} placeholder="Coffee Beans Arabica" />
              </div>
              
              <div className="form-group">
                <label>Unit of Measure</label>
                <select name="unit_of_measure" value={formData.unit_of_measure} onChange={handleInputChange}>
                  <option value="kg">Kilograms (kg)</option>
                  <option value="gram">Grams (g)</option>
                  <option value="liter">Liters (L)</option>
                  <option value="ml">Milliliters (ml)</option>
                  <option value="pcs">Pieces (pcs)</option>
                  <option value="portion">Portion</option>
                </select>
              </div>

              {formData.product_type === 'FINISHED_GOOD' && (
                <div className="form-group">
                  <label>Selling Price (Rp)</label>
                  <input required type="number" name="base_price" min="0" value={formData.base_price} onChange={handleInputChange} />
                </div>
              )}

              <div className="form-group">
                <label>Minimum Stock Alert Level</label>
                <input required type="number" name="minimum_stock_level" min="0" value={formData.minimum_stock_level} onChange={handleInputChange} />
              </div>

              <div className="panel-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsPanelOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Product</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
