import type { Conversation, Store } from '../../../types/index.js';

export type ThreadRole = 'as_buyer' | 'as_merchant' | 'both' | 'none';
export type ChatTab = 'all' | 'buyer' | 'merchant';

export interface ChatUserSnapshot {
  id?: string;
  full_name: string;
  avatar_url?: string;
}

export interface ThreadContext {
  role: ThreadRole;
  title: string;
  subtitle: string;
  avatarText: string;
  avatarUrl?: string;
  counterpartId: string;
  storeName: string;
  pickupLocation: string;
}

export interface ChatViewer {
  id: string;
  hasStore?: boolean;
  store_id?: string;
}

/**
 * Menentukan peran pengguna saat ini dalam thread obrolan.
 * Prioritas: flag server `is_buyer_view`, `store.owner_id`, lalu `me.store_id`.
 */
export function getMyRoleInThread(
  conv: Conversation,
  me: ChatViewer | string | null | undefined,
  store?: Store | null
): ThreadRole {
  if (!me) return 'none';
  const meId = typeof me === 'string' ? me : me.id;
  if (!meId) return 'none';
  const meHasStore = typeof me === 'object' ? Boolean(me.hasStore) : false;
  const meStoreId = typeof me === 'object' ? me.store_id : undefined;

  const isBuyer = conv.buyer_id === meId || conv.is_buyer_view === true;
  const isMerchant =
    conv.is_buyer_view === false ||
    Boolean(store?.owner_id && store.owner_id === meId) ||
    Boolean(meHasStore && meStoreId && meStoreId === conv.store_id);

  if (isBuyer && isMerchant) return 'both';
  if (isBuyer) return 'as_buyer';
  if (isMerchant) return 'as_merchant';
  return 'none';
}

/**
 * Menentukan display name & meta lawan bicara sesuai peran.
 */
export function resolveCounterpart(
  conv: Conversation,
  me: ChatViewer | string | null | undefined,
  store?: Store | null,
  users?: Record<string, ChatUserSnapshot>,
  preferredRole?: 'as_buyer' | 'as_merchant'
): ThreadContext {
  const meId = typeof me === 'string' ? me : (me?.id ?? '');
  let role = getMyRoleInThread(conv, me, store);
  if (role === 'both' && preferredRole) {
    role = preferredRole;
  }

  const storeName = store?.name || conv.store_id;
  const pickup = store?.pickup_location || 'Kampus UNIDA';

  if (role === 'as_merchant') {
    const buyer = users?.[conv.buyer_id];
    const buyerName = buyer?.full_name || 'Civitas Pembeli';
    return {
      role,
      title: buyerName,
      subtitle: `Pembeli · Untuk toko: ${storeName}`,
      avatarText: (buyerName.trim().charAt(0) || 'P').toUpperCase(),
      avatarUrl: buyer?.avatar_url,
      counterpartId: conv.buyer_id,
      storeName,
      pickupLocation: pickup,
    };
  }

  const owner = store?.owner_id ? users?.[store.owner_id] : undefined;
  const ownerName = owner?.full_name || 'Penjual';
  return {
    role,
    title: storeName,
    subtitle: `${ownerName} · ${pickup}`,
    avatarText: (storeName.trim().charAt(0) || 'T').toUpperCase(),
    avatarUrl: store?.logo_url,
    counterpartId: (store?.owner_id && store.owner_id !== meId) ? store.owner_id : conv.store_id,
    storeName,
    pickupLocation: pickup,
  };
}
