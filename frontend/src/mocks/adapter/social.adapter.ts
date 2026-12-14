import type {
  ChatOverview,
  ChatUserProfile,
  Conversation,
  Message,
  Review,
  Store,
  WishlistItem,
} from '../../types/index.js';
import { delay } from '../../utils/format.js';
import { readJSON, safeStorage, writeJSON } from '../../utils/storage.js';
import { currentSession } from './mock-auth.js';
import {
  allConversations,
  allMessages,
  allOrders,
  allProducts,
  allReviews,
  allStores,
  allUsers,
  allWishlist,
  extraConversations,
  extraMessages,
  extraOrderItems,
  extraReviews,
  extraWishlist,
  KEYS,
  saveConversations,
  saveMessages,
  saveReviews,
  saveWishlist,
  seedOrderItems,
  seedWishlist,
} from './mock-db.js';
import { catalogMock } from './catalog.adapter.js';

function isParticipant(conv: Conversation, userId: string): boolean {
  if (conv.buyer_id === userId) return true;
  const st = allStores().find((s) => s.id === conv.store_id);
  return Boolean(st && st.owner_id === userId);
}

export const socialMock = {
  async getWishlist(): Promise<WishlistItem[]> {
    await delay(30);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk membuka wishlist.');
    return allWishlist()
      .filter((w) => w.user_id === me.id)
      .map((w) => ({
        ...w,
        product: allProducts().find((p) => p.id === w.product_id),
      }))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async isWishlisted(productId: string): Promise<boolean> {
    await delay(20);
    const me = currentSession();
    if (!me) return false;
    return allWishlist().some((w) => w.user_id === me.id && w.product_id === productId);
  },

  async addToWishlist(productId: string): Promise<WishlistItem[]> {
    await delay(40);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk menyimpan wishlist.');
    const p = allProducts().find((x) => x.id === productId);
    if (!p) throw new Error('Produk tidak ditemukan.');
    const st = allStores().find((x) => x.id === p.store_id);
    if (p.status !== 'published' || !st || st.status !== 'active') {
      throw new Error('Produk tidak tersedia untuk wishlist.');
    }
    if (allWishlist().some((w) => w.user_id === me.id && w.product_id === productId)) {
      throw new Error('Sudah ada di wishlist.');
    }
    extraWishlist().push({
      id: `w-${Date.now()}`,
      user_id: me.id,
      product_id: productId,
      created_at: new Date().toISOString(),
    });
    saveWishlist();
    return allWishlist().filter((w) => w.user_id === me.id);
  },

  async removeFromWishlist(productId: string): Promise<WishlistItem[]> {
    await delay(40);
    const me = currentSession();
    if (!me) throw new Error('Wajib login.');
    const wl = extraWishlist();
    const i = wl.findIndex((w) => w.user_id === me.id && w.product_id === productId);
    if (i >= 0) {
      wl.splice(i, 1);
      saveWishlist();
    } else if (seedWishlist.some((w) => w.user_id === me.id && w.product_id === productId)) {
      const tomb = readJSON<string[]>(KEYS.WL_DEL, []);
      const seed = seedWishlist.find((w) => w.user_id === me.id && w.product_id === productId)!;
      if (!tomb.includes(seed.id)) {
        tomb.push(seed.id);
        writeJSON(KEYS.WL_DEL, tomb);
      }
    }
    return allWishlist().filter((w) => w.user_id === me.id);
  },

  async getConversations(): Promise<Conversation[]> {
    await delay(30);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk membuka chat.');
    const mineStores = new Set(allStores().filter((s) => s.owner_id === me.id).map((s) => s.id));
    return allConversations()
      .filter((c) => c.buyer_id === me.id || mineStores.has(c.store_id))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async getOrCreateConversation(storeId: string): Promise<Conversation> {
    await delay(40);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk chat.');
    const st = allStores().find((x) => x.id === storeId);
    if (!st) throw new Error('Toko tidak ditemukan.');
    if (st.owner_id === me.id) throw new Error('Tidak bisa chat toko sendiri.');
    const ex = allConversations().find((c) => c.buyer_id === me.id && c.store_id === storeId);
    if (ex) return ex;
    const c: Conversation = {
      id: `conv-${Date.now()}`,
      buyer_id: me.id,
      store_id: storeId,
      created_at: new Date().toISOString(),
    };
    extraConversations().push(c);
    saveConversations();
    return c;
  },

  async getOrCreateConversationForOrder(storeId: string, buyerId: string): Promise<Conversation> {
    await delay(40);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk chat.');
    const st = allStores().find((x) => x.id === storeId);
    if (!st) throw new Error('Toko tidak ditemukan.');
    if (st.owner_id === buyerId) throw new Error('Tidak bisa chat toko sendiri.');
    if (me.id !== buyerId && me.id !== st.owner_id) {
      throw new Error('Bukan peserta pesanan ini.');
    }
    const ex = allConversations().find((c) => c.buyer_id === buyerId && c.store_id === storeId);
    if (ex) return ex;
    const c: Conversation = {
      id: `conv-${Date.now()}`,
      buyer_id: buyerId,
      store_id: storeId,
      created_at: new Date().toISOString(),
    };
    extraConversations().push(c);
    saveConversations();
    return c;
  },

  async getMessages(convId: string): Promise<{ messages: Message[]; hidden: number }> {
    await delay(30);
    const me = currentSession();
    if (!me) throw new Error('Wajib login.');
    const conv = allConversations().find((c) => c.id === convId);
    if (!conv) throw new Error('Thread tidak ditemukan.');
    if (!isParticipant(conv, me.id)) throw new Error('Bukan peserta thread ini.');
    const cutoff = Date.now() - 7 * 86400000;
    const all = allMessages()
      .filter((m) => m.conversation_id === convId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    const visible = all.filter((m) => new Date(m.created_at).getTime() >= cutoff);
    return { messages: visible, hidden: all.length - visible.length };
  },

  async sendMessage(convId: string, body: string): Promise<Message> {
    await delay(40);
    const me = currentSession();
    if (!me) throw new Error('Wajib login.');
    const conv = allConversations().find((c) => c.id === convId);
    if (!conv) throw new Error('Thread tidak ditemukan.');
    if (!isParticipant(conv, me.id)) throw new Error('Bukan peserta thread ini.');
    const text = body.trim();
    if (!text) throw new Error('Pesan tidak boleh kosong.');
    if (text.length > 2000) throw new Error('Pesan maksimal 2000 karakter.');
    const m: Message = {
      id: `m-${Date.now()}`,
      conversation_id: convId,
      sender_id: me.id,
      body: text,
      created_at: new Date().toISOString(),
    };
    extraMessages().push(m);
    saveMessages();
    return m;
  },

  markConversationAsRead(convId: string): void {
    const me = currentSession();
    if (!me) return;
    safeStorage.setItem(`souqna:chat_read:${convId}:${me.id}`, new Date().toISOString());
  },

  async getChatOverview(): Promise<ChatOverview> {
    const me = currentSession();
    if (!me) {
      return {
        conversations: [],
        stores: {},
        users: {},
        lastMessages: {},
        unreadCounts: {},
        totalUnread: 0,
      };
    }

    const convs = await this.getConversations();
    const storesMap: Record<string, Store> = {};
    const usersMap: Record<string, ChatUserProfile> = {};
    const lastMsgMap: Record<string, Message> = {};
    const unreadMap: Record<string, number> = {};
    let totalUnread = 0;

    const allStoresList = await catalogMock.getStores();
    for (const s of allStoresList) storesMap[s.id] = s;

    for (const u of allUsers()) {
      usersMap[u.id] = { full_name: u.full_name, avatar_url: u.avatar_url };
    }

    const cutoff = Date.now() - 7 * 86400000;
    for (const c of convs) {
      if (!storesMap[c.store_id]) {
        const s = await catalogMock.getStore(c.store_id);
        if (s) storesMap[c.store_id] = s;
      }

      const msgRes = await this.getMessages(c.id);
      const msgs = msgRes.messages.filter((m) => new Date(m.created_at).getTime() >= cutoff);
      if (msgs.length > 0) {
        lastMsgMap[c.id] = msgs[msgs.length - 1];
      }

      const lr = safeStorage.getItem(`souqna:chat_read:${c.id}:${me.id}`);
      const lastReadTime = lr ? new Date(lr).getTime() : 0;
      const unreadForThis = msgs.filter(
        (m) => m.sender_id !== me.id && new Date(m.created_at).getTime() > lastReadTime
      ).length;
      unreadMap[c.id] = unreadForThis;
      totalUnread += unreadForThis;
    }

    return {
      conversations: convs,
      stores: storesMap,
      users: usersMap,
      lastMessages: lastMsgMap,
      unreadCounts: unreadMap,
      totalUnread,
    };
  },

  async getReviews(productId: string): Promise<Review[]> {
    await delay();
    return allReviews()
      .filter((r) => r.product_id === productId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async getReviewForItem(orderItemId: string): Promise<Review | null> {
    await delay(20);
    return allReviews().find((r) => r.order_item_id === orderItemId) ?? null;
  },

  async createReview(
    orderItemId: string,
    rating: number,
    reviewText?: string
  ): Promise<Review> {
    await delay(50);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk menulis ulasan.');
    const rVal = Math.floor(Number(rating));
    if (!Number.isFinite(rVal) || rVal < 1 || rVal > 5) throw new Error('Rating 1–5.');
    const oi = [...seedOrderItems, ...extraOrderItems()].find((x) => x.id === orderItemId);
    if (!oi) throw new Error('Item pesanan tidak ditemukan.');
    const ord = allOrders().find((o) => o.id === oi.order_id);
    if (!ord) throw new Error('Pesanan tidak ditemukan.');
    if (ord.buyer_id !== me.id) throw new Error('Hanya pembeli pemilik pesanan yang bisa mengulas.');
    if (ord.status !== 'completed') throw new Error('Ulasan hanya untuk pesanan yang sudah selesai.');
    if (allReviews().some((x) => x.order_item_id === orderItemId)) {
      throw new Error('Sudah memberi ulasan untuk item ini.');
    }
    const r: Review = {
      id: `rev-${Date.now()}`,
      order_item_id: orderItemId,
      product_id: oi.product_id,
      buyer_id: me.id,
      rating: rVal,
      review_text: reviewText?.trim() || undefined,
      created_at: new Date().toISOString(),
    };
    extraReviews().push(r);
    saveReviews();
    return r;
  },
};
