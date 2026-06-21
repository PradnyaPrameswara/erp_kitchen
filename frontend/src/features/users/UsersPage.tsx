/**
 * F&B ERP System — User Management Page
 * CRUD interface for Admin and Manager roles.
 */

import { useState, useEffect } from 'react';
import { useAuthStore } from '../../stores/authStore';
import apiClient from '../../lib/apiClient';
import toast from 'react-hot-toast';
import './UsersPage.css';

interface User {
  id: string;
  username: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export default function UsersPage() {
  const { user: currentUser } = useAuthStore();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState({
    username: '',
    full_name: '',
    email: '',
    password: '',
    role: 'STAFF',
  });

  const fetchUsers = async () => {
    try {
      setIsLoading(true);
      const res = await apiClient.get('/users/');
      setUsers(res.data.users);
    } catch (error) {
      toast.error("Failed to load users");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/users/', formData);
      toast.success("User created successfully!");
      setIsPanelOpen(false);
      setFormData({ username: '', full_name: '', email: '', password: '', role: 'STAFF' });
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || "Failed to create user");
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (userId === currentUser?.id) {
      toast.error("Cannot deactivate your own account.");
      return;
    }
    
    if (window.confirm("Are you sure you want to deactivate this user?")) {
      try {
        await apiClient.delete(`/users/${userId}`);
        toast.success("User deactivated.");
        fetchUsers();
      } catch (error) {
        toast.error("Failed to deactivate user");
      }
    }
  };

  return (
    <div className="users-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">Manage staff accounts and system roles.</p>
        </div>
        <button className="btn-primary" onClick={() => setIsPanelOpen(true)}>
          + Add New User
        </button>
      </div>

      <div className="table-container">
        {isLoading ? (
          <div className="loading-state">Loading users...</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={!u.is_active ? 'inactive-row' : ''}>
                  <td>
                    <div className="user-cell">
                      <div className="user-avatar">{u.full_name.charAt(0)}</div>
                      <div className="user-details">
                        <span className="user-fullname">{u.full_name}</span>
                        <span className="user-email">{u.email}</span>
                      </div>
                    </div>
                  </td>
                  <td className="mono-text">{u.username}</td>
                  <td>
                    <span className={`role-badge role-badge--${u.role.toLowerCase()}`}>
                      {u.role}
                    </span>
                  </td>
                  <td>
                    <span className={`status-badge ${u.is_active ? 'status-badge--success' : 'status-badge--warning'}`}>
                      {u.is_active ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button 
                        className="btn-icon btn-icon--danger"
                        onClick={() => handleDeleteUser(u.id)}
                        disabled={!u.is_active || u.id === currentUser?.id}
                        title={u.id === currentUser?.id ? "Cannot deactivate yourself" : "Deactivate user"}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-state">No users found.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Slide-out Panel for Creating User */}
      {isPanelOpen && (
        <div className="slide-panel-overlay" onClick={() => setIsPanelOpen(false)}>
          <div className="slide-panel animate-slide-in-right" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h2>Add New User</h2>
              <button className="btn-close" onClick={() => setIsPanelOpen(false)}>✕</button>
            </div>
            
            <form className="panel-form" onSubmit={handleCreateUser}>
              <div className="form-group">
                <label>Full Name</label>
                <input required type="text" name="full_name" value={formData.full_name} onChange={handleInputChange} placeholder="John Doe" />
              </div>
              
              <div className="form-group">
                <label>Email</label>
                <input required type="email" name="email" value={formData.email} onChange={handleInputChange} placeholder="john@example.com" />
              </div>
              
              <div className="form-group">
                <label>Username</label>
                <input required type="text" name="username" value={formData.username} onChange={handleInputChange} placeholder="johndoe" />
              </div>
              
              <div className="form-group">
                <label>Password</label>
                <input required type="password" name="password" value={formData.password} onChange={handleInputChange} placeholder="Min. 6 characters" />
              </div>
              
              <div className="form-group">
                <label>Role</label>
                <select name="role" value={formData.role} onChange={handleInputChange}>
                  <option value="STAFF">Staff (POS & KDS only)</option>
                  <option value="ADMIN">Admin (Inventory & Procurement)</option>
                  <option value="MANAGER">Manager (Full Access)</option>
                </select>
              </div>

              <div className="panel-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsPanelOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Create User</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
