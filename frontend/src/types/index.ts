/**
 * F&B ERP System — Global TypeScript Types
 */

// ─── User & Auth ────────────────────────────────

export const UserRole = {
  STAFF: 'STAFF',
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
} as const;

export type UserRole = typeof UserRole[keyof typeof UserRole];

export interface User {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  last_login: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface Batch {
  id: string;
  batch_number: string;
  remaining_quantity: number;
  expiration_date?: string | null;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  product_type: string;
  unit_of_measure: string;
  base_price: number;
  average_cost: number;
  current_stock: number;
  minimum_stock_level: number;
  is_active: boolean;
  menu_status: string;
  is_published: boolean;
  approved_by?: string | null;
  approved_at?: string | null;
  category?: {
    id: string;
    name: string;
  } | null;
  batches?: Batch[];
}

export interface SalesOrderItem {
  id: string;
  product_id: string;
  product_name?: string | null;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  subtotal: number;
  notes?: string | null;
}

export interface SalesOrder {
  id: string;
  order_number: string;
  table_number?: string | null;
  customer_id?: string | null;
  customer_name?: string | null;
  order_name?: string | null;
  order_type: string;
  status: string;
  total_amount: number;
  total_cogs: number;
  user_id?: string | null;
  created_at: string;
  updated_at: string;
  items: SalesOrderItem[];
}

export interface UserCreateRequest {
  username: string;
  email: string;
  password: string;
  full_name: string;
  role: UserRole;
}

export interface UserUpdateRequest {
  email?: string;
  full_name?: string;
  role?: UserRole;
  is_active?: boolean;
}

export interface UserListResponse {
  users: User[];
  total: number;
  page: number;
  page_size: number;
}

export interface Customer {
  id: string;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  tier: string;
  loyalty_points: number;
  notes?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PurchaseOrderItem {
  id: string;
  product_id: string;
  product_name?: string | null;
  quantity: number;
  unit_cost: number;
  subtotal: number;
  notes?: string | null;
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  supplier_id: string;
  supplier_name?: string | null;
  status: string;
  total_amount: number;
  approved_by?: string | null;
  approved_at?: string | null;
  created_at: string;
  updated_at: string;
  items: PurchaseOrderItem[];
}

export interface RecipeItem {
  id: string;
  ingredient_id: string;
  ingredient_name?: string | null;
  quantity: number;
  unit_of_measure?: string | null;
  unit_cost: number;
}

export interface Recipe {
  id: string;
  product_id: string;
  product_name?: string | null;
  notes?: string | null;
  total_cogs: number;
  created_at: string;
  updated_at: string;
  items: RecipeItem[];
}

export interface DashboardSummary {
  kpis: {
    revenue_today: number;
    orders_today: number;
    cogs_ratio: number;
    low_stock_alerts: number;
    active_customers: number;
    avg_kitchen_time_minutes?: number | null;
  };
  top_items: { name: string; orders: number; revenue: number }[];
  recent_orders: {
    order_number: string;
    table_number?: string | null;
    items: number;
    total: number;
    status: string;
  }[];
}

// ─── Notifications ──────────────────────────────

export interface NotificationItem {
  id: string;
  type: 'low_stock' | 'pending_po' | 'received_po';
  title: string;
  message: string;
  severity: 'warning' | 'info' | 'success';
  entity_id?: string | null;
  created_at: string;
}

export interface NotificationsResponse {
  notifications: NotificationItem[];
  total_count: number;
}

// ─── API ────────────────────────────────────────

export interface ApiError {
  detail: string;
}

// ─── Navigation ─────────────────────────────────

export interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles: UserRole[];
  badge?: string;
}
