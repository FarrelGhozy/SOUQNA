import type { Conversation, Message, WishlistItem } from '../../types/index.js';
import { mapProductFromBackend } from './catalog.mapper.js';

type RawRecord = Record<string, unknown>;

function asRec(val: unknown): RawRecord {
  return val && typeof val === 'object' ? (val as RawRecord) : {};
}

export function mapWishlistItemFromBackend(raw: unknown): WishlistItem {
  const w = asRec(raw);
  const prod = asRec(w.product);
  return {
    id: String(w.id ?? ''),
    user_id: String(w.user_id ?? w.userId ?? ''),
    product_id: String(w.product_id ?? w.productId ?? prod.id ?? ''),
    created_at: String(w.created_at ?? w.createdAt ?? new Date().toISOString()),
    product: w.product ? mapProductFromBackend(w.product) : undefined,
  };
}

export function mapConversationFromBackend(raw: unknown): Conversation {
  const c = asRec(raw);
  const buyerRec = asRec(c.buyer);
  const storeRec = asRec(c.store);
  return {
    id: String(c.id ?? ''),
    buyer_id: String(c.buyer_id ?? c.buyerId ?? buyerRec.id ?? ''),
    store_id: String(c.store_id ?? c.storeId ?? storeRec.id ?? ''),
    created_at: String(c.created_at ?? c.createdAt ?? c.updated_at ?? new Date().toISOString()),
    ...(typeof c.is_buyer_view === 'boolean' ? { is_buyer_view: c.is_buyer_view } : {}),
  };
}

export function mapMessageFromBackend(raw: unknown, fallbackConvId = ''): Message {
  const m = asRec(raw);
  return {
    id: String(m.id ?? ''),
    conversation_id: String(m.conversation_id ?? m.conversationId ?? fallbackConvId),
    sender_id: String(m.sender_id ?? m.senderId ?? ''),
    body: String(m.body ?? ''),
    created_at: String(m.created_at ?? m.createdAt ?? new Date().toISOString()),
  };
}
