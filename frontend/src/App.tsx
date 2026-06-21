/**
 * F&B ERP System — App Root Component
 * Sets up routing for the entire application.
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

import LoginPage from './features/auth/LoginPage';
import DashboardLayout from './components/layout/DashboardLayout';
import DashboardHome from './features/dashboard/DashboardHome';
import UsersPage from './features/users/UsersPage';
import InventoryPage from './features/inventory/InventoryPage';
import PosPage from './features/pos/PosPage';
import KitchenPage from './features/kitchen/KitchenPage';
import ProcurementPage from './features/procurement/ProcurementPage';
import RecipesPage from './features/recipes/RecipesPage';
import CustomersPage from './features/customers/CustomersPage';
import ReportsPage from './features/reports/ReportsPage';
import OrdersHistoryPage from './features/sales/OrdersHistoryPage';
import ProtectedRoute from './components/layout/ProtectedRoute';
import { UserRole } from './types';

function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#1a2236',
            color: '#f1f5f9',
            border: '1px solid rgba(148, 163, 184, 0.12)',
          },
        }}
      />
      <Routes>
        {/* Public */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected Dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardHome />} />
          <Route path="pos" element={<PosPage />} />
          <Route path="orders" element={<OrdersHistoryPage />} />
          <Route path="kitchen" element={<KitchenPage />} />
          <Route
            path="inventory"
            element={
              <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.MANAGER]}>
                <InventoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="procurement"
            element={
              <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.MANAGER]}>
                <ProcurementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="recipes"
            element={
              <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.MANAGER]}>
                <RecipesPage />
              </ProtectedRoute>
            }
          />
          <Route path="customers" element={<CustomersPage />} />
          <Route
            path="reports"
            element={
              <ProtectedRoute allowedRoles={[UserRole.MANAGER]}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="users"
            element={
              <ProtectedRoute allowedRoles={[UserRole.MANAGER, UserRole.ADMIN]}>
                <UsersPage />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Root redirect */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
