import type { Product, Store } from './catalog.js';

export interface WishlistItem {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  product?: Product;
}

export interface Conversation {
  id: string;
  buyer_id: string;
  store_id: string;
  created_at: string;
  is_buyer_view?: boolean;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface Review {
  id: string;
  order_item_id: string;
  product_id: string;
  buyer_id: string;
  rating: number;
  review_text?: string;
  created_at: string;
}

export interface ChatUserProfile {
  full_name: string;
  avatar_url?: string;
}

export interface ChatOverview {
  conversations: Conversation[];
  stores: Record<string, Store>;
  users: Record<string, ChatUserProfile>;
  lastMessages: Record<string, Message>;
  unreadCounts: Record<string, number>;
  totalUnread: number;
}
