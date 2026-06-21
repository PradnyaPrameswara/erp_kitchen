/**
 * F&B ERP System — Customers Page
 */

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import type { Customer } from '../../types';
import './CustomersPage.css';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    tier: 'BASIC',
    loyalty_points: 0,
  });

  const fetchCustomers = async () => {
    try {
      setIsLoading(true);
      const res = await apiClient.get('/customers', { params: { page_size: 100 } });
      setCustomers(res.data.customers ?? []);
    } catch {
      toast.error('Failed to load customers');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleCreateCustomer = async () => {
    if (!form.full_name.trim()) {
      toast.error('Customer name is required');
      return;
    }
    try {
      await apiClient.post('/customers', form);
      toast.success('Customer created');
      setForm({ full_name: '', email: '', phone: '', tier: 'BASIC', loyalty_points: 0 });
      fetchCustomers();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to create customer');
    }
  };

  const deactivateCustomer = async (customerId: string) => {
    if (!window.confirm('Deactivate this customer?')) return;
    try {
      await apiClient.delete(`/customers/${customerId}`);
      toast.success('Customer deactivated');
      fetchCustomers();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to deactivate customer');
    }
  };

  return (
    <div className="customers-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-subtitle">Track loyalty points and customer tiers.</p>
        </div>
        <button className="btn-secondary" onClick={fetchCustomers}>
          Refresh
        </button>
      </div>

      <div className="customers-grid">
        <section className="customers-panel">
          <h2>Add Customer</h2>
          <div className="form-grid">
            <input
              className="cust-input"
              placeholder="Full name"
              value={form.full_name}
              onChange={(event) => setForm((prev) => ({ ...prev, full_name: event.target.value }))}
            />
            <input
              className="cust-input"
              placeholder="Email"
              value={form.email}
              onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
            />
            <input
              className="cust-input"
              placeholder="Phone"
              value={form.phone}
              onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
            />
            <select
              className="cust-input"
              value={form.tier}
              onChange={(event) => setForm((prev) => ({ ...prev, tier: event.target.value }))}
            >
              <option value="BASIC">Basic</option>
              <option value="SILVER">Silver</option>
              <option value="GOLD">Gold</option>
              <option value="PLATINUM">Platinum</option>
            </select>
            <input
              className="cust-input"
              type="number"
              min={0}
              value={form.loyalty_points}
              onChange={(event) => setForm((prev) => ({ ...prev, loyalty_points: Number(event.target.value) }))}
            />
            <button className="btn-primary" onClick={handleCreateCustomer}>
              Save Customer
            </button>
          </div>
        </section>

        <section className="customers-panel">
          <h2>Customer List</h2>
          {isLoading ? (
            <div className="panel-empty">Loading customers...</div>
          ) : customers.length === 0 ? (
            <div className="panel-empty">No customers found.</div>
          ) : (
            <div className="customers-list">
              {customers.map((customer) => (
                <div key={customer.id} className="customer-card">
                  <div>
                    <h3>{customer.full_name}</h3>
                    <p className="muted">{customer.email || 'No email'}</p>
                    <span className="tier-pill">{customer.tier}</span>
                  </div>
                  <div className="customer-meta">
                    <span>{customer.loyalty_points} pts</span>
                    {customer.is_active && (
                      <button className="btn-ghost" onClick={() => deactivateCustomer(customer.id)}>
                        Deactivate
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
