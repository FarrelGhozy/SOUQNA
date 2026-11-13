import type { Conversation, Store } from '../types/index.js';

export type ThreadRole = 'as_buyer' | 'as_merchant' | 'both' | 'none';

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

/**
 * Menentukan peran pengguna saat ini dalam thread obrolan:
 * - as_buyer: pengguna adalah pembeli (buyer_id == me.id)
 * - as_merchant: pengguna adalah pemilik gerai toko (store.owner_id == me.id)
 * - both: self-chat (kasus anomali/legacy)
 * - none: bukan peserta thread
 */
export function getMyRoleInThread(
  conv: Conversation,
  me: { id: string } | string | null | undefined,
  store?: Store | null
): ThreadRole {
  if (!me) return 'none';
  const meId = typeof me === 'string' ? me : me.id;
  if (!meId) return 'none';

  const isBuyer = conv.buyer_id === meId;
  const isMerchant = store ? store.owner_id === meId : false;

  if (isBuyer && isMerchant) return 'both';
  if (isBuyer) return 'as_buyer';
  if (isMerchant) return 'as_merchant';
  return 'none';
}

/**
 * Menentukan display name & meta lawan bicara sesuai peran:
 * - as_buyer: judul = Nama Toko, subjudul = Nama Penjual + pickup_location
 * - as_merchant: judul = Nama Pembeli, subjudul = Untuk toko: Nama Toko
 * Jangan pernah tampilkan toko sendiri sebagai lawan di sisi merchant.
 */
export function resolveCounterpart(
  conv: Conversation,
  me: { id: string } | string | null | undefined,
  store?: Store | null,
  users?: Record<string, ChatUserSnapshot>,
  preferredRole?: 'as_buyer' | 'as_merchant'
): ThreadContext {
  const meId = typeof me === 'string' ? me : me?.id ?? '';
  let role = getMyRoleInThread(conv, meId, store);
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
      subtitle: `Untuk toko: ${storeName}`,
      avatarText: (buyerName.trim().charAt(0) || 'P').toUpperCase(),
      avatarUrl: buyer?.avatar_url,
      counterpartId: conv.buyer_id,
      storeName,
      pickupLocation: pickup,
    };
  }

  // as_buyer or fallback
  const owner = store?.owner_id ? users?.[store.owner_id] : undefined;
  const ownerName = owner?.full_name || 'Penjual';
  return {
    role,
    title: storeName,
    subtitle: `${ownerName} · ${pickup}`,
    avatarText: (storeName.trim().charAt(0) || 'T').toUpperCase(),
    avatarUrl: undefined,
    counterpartId: store?.owner_id || conv.store_id,
    storeName,
    pickupLocation: pickup,
  };
}
