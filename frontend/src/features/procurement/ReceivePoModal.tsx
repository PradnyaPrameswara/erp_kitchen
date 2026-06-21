import { useState } from 'react';
import type { PurchaseOrder } from '../../types';
import apiClient from '../../lib/apiClient';
import toast from 'react-hot-toast';

interface ReceivePoModalProps {
  order: PurchaseOrder;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ReceivePoModal({ order, onClose, onSuccess }: ReceivePoModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expirations, setExpirations] = useState<Record<string, string>>({});

  const handleDateChange = (productId: string, value: string) => {
    setExpirations(prev => ({
      ...prev,
      [productId]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const itemsPayload = order.items.map(item => {
      const expDate = expirations[item.product_id];
      return {
        product_id: item.product_id,
        // Convert to ISO 8601 if present, else null
        expiration_date: expDate ? new Date(expDate).toISOString() : null,
      };
    });

    try {
      await apiClient.post(`/procurement/purchase-orders/${order.id}/receive`, {
        items: itemsPayload
      });
      toast.success('Stock received and inventory updated!');
      onSuccess();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to receive stock');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay animate-fade-in" onClick={onClose}>
      <div className="modal-content animate-fade-in-scale" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px' }}>
        <div className="modal-header">
          <h2>Receive Purchase Order</h2>
          <button className="btn-close" onClick={onClose}>✕</button>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ maxHeight: '400px', overflowY: 'auto' }}>
            <p style={{ marginBottom: '16px', color: 'var(--text-secondary)' }}>
              Please review the incoming items for PO <strong>{order.po_number}</strong>. You can optionally set expiration dates for perishables.
            </p>

            <table className="table" style={{ marginBottom: 0 }}>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Quantity</th>
                  <th>Expiration Date (Optional)</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map(item => (
                  <tr key={item.id}>
                    <td>{item.product_name}</td>
                    <td>{item.quantity}</td>
                    <td>
                      <input
                        type="date"
                        className="form-control"
                        style={{ padding: '6px', width: '100%' }}
                        value={expirations[item.product_id] || ''}
                        onChange={e => handleDateChange(item.product_id, e.target.value)}
                        min={new Date().toISOString().split('T')[0]} // Cannot expire in the past
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Receiving...' : 'Confirm Received'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
