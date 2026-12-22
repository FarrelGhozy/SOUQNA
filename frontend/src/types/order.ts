export interface CartItem {
  id: string;
  user_id: string;
  product_variant_id: string;
  quantity: number;
}

export interface CartLine {
  id: string;
  variant_id: string;
  quantity: number;
}

export interface CartDetailed {
  id: string;
  variant_id: string;
  quantity: number;
  product_id: string;
  product_name: string;
  store_id: string;
  store_name: string;
  variant_label: string;
  unit_price: number;
  line_total: number;
  stock_quantity: number;
  purchasable: boolean;
  block_reason?: string;
  image_url?: string;
  delivery_available?: boolean;
}

export type FulfillmentMethod = 'pickup' | 'merchant_delivery';

export interface Checkout {
  id: string;
  buyer_id: string;
  checkout_code: string;
  subtotal: number;
  discount_total: number;
  grand_total: number;
  created_at: string;
}

export type OrderStatus =
  | 'pending_merchant_confirmation'
  | 'accepted'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'received_by_buyer'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export interface Order {
  id: string;
  checkout_id: string;
  store_id: string;
  buyer_id: string;
  status: OrderStatus;
  payment_method: 'cod';
  payment_status: 'unpaid' | 'paid';
  delivery_method: FulfillmentMethod;
  delivery_fee: number;
  subtotal: number;
  discount_amount: number;
  grand_total: number;
  buyer_note?: string;
  created_at: string;
  handover_location_snapshot?: string;
  buyer_name_snapshot?: string;
  buyer_phone_snapshot?: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_variant_id: string;
  product_name_snapshot: string;
  variant_options_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  line_total: number;
}

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  from_status: string;
  to_status: OrderStatus;
  changed_by: string;
  note?: string;
  created_at: string;
}

export interface StoreBreakdown {
  store_id: string;
  store_name: string;
  lines: CartDetailed[];
  delivery_method: FulfillmentMethod;
  delivery_fee: number;
  subtotal: number;
  discount_amount: number;
  grand_total: number;
}

export interface CheckoutInput {
  items: { variant_id: string; quantity: number }[];
  fulfillment: Record<string, { method: FulfillmentMethod; location?: string }>;
  voucher_code?: string;
  buyer_note?: string;
}

export interface CheckoutPreview {
  perStore: StoreBreakdown[];
  subtotal: number;
  discount_total: number;
  delivery_total: number;
  grand_total: number;
  voucher_code?: string;
}

export interface CheckoutResult {
  checkout: Checkout;
  orders: Order[];
  items: OrderItem[];
}

export type OrderAction =
  | 'cancel'
  | 'accept'
  | 'reject'
  | 'ready-for-pickup'
  | 'out-for-delivery'
  | 'confirm-received'
  | 'mark-paid';
