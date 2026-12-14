import type { Store } from './catalog.js';

export interface AdminStoreItem extends Store {
  owner_name: string;
  owner_email: string;
  products_count: number;
  orders_count: number;
}

export interface Voucher {
  id: string;
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed_amount';
  discount_value: number;
  minimum_subtotal: number;
  maximum_discount?: number;
  usage_limit?: number;
  used_count?: number;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
}

export interface AdminAuditLog {
  id: string;
  admin_user_id: string;
  admin_name?: string;
  action: string;
  target_type: string;
  target_id: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface AdminStats {
  users: number;
  stores: number;
  activeStores: number;
  products: number;
  publishedProducts: number;
  orders: number;
  ordersByStatus: Record<string, number>;
  revenue: number;
  activeVouchers: number;
  reviews: number;
  conversations: number;
}
