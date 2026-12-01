import { describe, expect, it } from 'bun:test';
import { api } from '../lib/api-client.js';
import { loginAs, logout, loginWithEmail, currentSession } from '../lib/mock-auth.js';
import { resolveCounterpart, getMyRoleInThread } from '../lib/chat-helpers.js';

describe('Chat & Floating Widget Logic', () => {
  it('rejects conversation access when unauthenticated', async () => {
    logout();
    expect(api.getConversations()).rejects.toThrow('Wajib login');
  });

  it('loads chat overview with stores, users, and last messages for logged in buyer', async () => {
    loginAs('buyer');
    const overview = await api.getChatOverview();
    expect(overview.conversations.length).toBeGreaterThan(0);
    expect(overview.stores['store-01']).toBeDefined();
    expect(overview.stores['store-01'].name).toBe('Kantin Sehat & Halal UNIDA Gontor');

    // Overview wajib mengembalikan mapping users
    expect(overview.users).toBeDefined();
    expect(overview.users['user-buyer-1']?.full_name).toBe('Budi Pembeli');
    expect(overview.users['user-merchant-1']?.full_name).toBe('Siti Kantin');
    expect(typeof overview.totalUnread).toBe('number');
  });

  it('allows sending message and updates last message preview', async () => {
    loginAs('buyer');
    const convs = await api.getConversations();
    const convId = convs[0].id;

    const testMsg = 'Halo penjual, apakah stok menu ini masih ada?';
    const sent = await api.sendMessage(convId, testMsg);
    expect(sent.body).toBe(testMsg);

    const msgs = await api.getMessages(convId);
    expect(msgs.messages.some((m) => m.body === testMsg)).toBe(true);

    const overview = await api.getChatOverview();
    expect(overview.lastMessages[convId]?.body).toBe(testMsg);
  });

  it('marks conversation as read without errors', async () => {
    loginAs('buyer');
    const convs = await api.getConversations();
    const convId = convs[0].id;
    expect(() => api.markConversationAsRead(convId)).not.toThrow();
  });

  it('differentiates display name per role: Store name for buyer vs Buyer name for merchant', async () => {
    // 1. Sisi Pembeli (Budi)
    loginWithEmail('budi@kampus.ac.id');
    const meBuyer = currentSession();
    expect(meBuyer?.id).toBe('user-buyer-1');

    const buyerOverview = await api.getChatOverview();
    const conv01 = buyerOverview.conversations.find((c) => c.id === 'conv-01')!;
    expect(conv01).toBeDefined();

    const buyerStore = buyerOverview.stores[conv01.store_id];
    const buyerCtx = resolveCounterpart(conv01, meBuyer, buyerStore, buyerOverview.users);

    expect(buyerCtx.role).toBe('as_buyer');
    expect(buyerCtx.title).toBe('Kantin Sehat & Halal UNIDA Gontor'); // Judul toko untuk pembeli
    expect(buyerCtx.subtitle).toContain('Siti Kantin'); // Subjudul nama pemilik gerai

    // 2. Sisi Penjual (Siti Kantin - pemilik store-01)
    loginWithEmail('siti@kantin.id');
    const meMerchant = currentSession();
    expect(meMerchant?.id).toBe('user-merchant-1');

    const merchantOverview = await api.getChatOverview();
    const merchantStore = merchantOverview.stores[conv01.store_id];
    const merchantCtx = resolveCounterpart(conv01, meMerchant, merchantStore, merchantOverview.users);

    expect(merchantCtx.role).toBe('as_merchant');
    expect(merchantCtx.title).toBe('Budi Pembeli'); // Judul nama pembeli untuk penjual
    expect(merchantCtx.subtitle).toBe('Untuk toko: Kantin Sehat & Halal UNIDA Gontor');
    // Penjual tidak boleh melihat toko sendiri sebagai lawan bicara
    expect(merchantCtx.title).not.toBe('Kantin Sehat & Halal UNIDA Gontor');
  });

  it('prevents self-chat in getOrCreateConversation when merchant chats own store', async () => {
    loginWithEmail('siti@kantin.id'); // Pemilik store-01
    await expect(api.getOrCreateConversation('store-01')).rejects.toThrow('Tidak bisa chat toko sendiri.');
  });

  it('allows merchant to resolve conversation for order via getOrCreateConversationForOrder', async () => {
    loginWithEmail('siti@kantin.id'); // Pemilik store-01
    // Resolve conversation by store_id + buyer_id
    const conv = await api.getOrCreateConversationForOrder('store-01', 'user-buyer-1');
    expect(conv.id).toBe('conv-01');
    expect(conv.buyer_id).toBe('user-buyer-1');
    expect(conv.store_id).toBe('store-01');
  });

  it('rejects unauthorized user trying to create/access order conversation', async () => {
    loginWithEmail('budi@kampus.ac.id');
    // Budi bukan pemilik store-02 dan bukan buyer 'user-merchant-2'
    await expect(
      api.getOrCreateConversationForOrder('store-02', 'user-merchant-2')
    ).rejects.toThrow();
  });

  it('correctly determines bubble alignment with isMe logic on both sides', async () => {
    const convId = 'conv-01';
    loginWithEmail('budi@kampus.ac.id');
    const meBuyer = currentSession()!;
    const buyerMsgs = await api.getMessages(convId);

    // Cari pesan dari buyer dan pesan dari merchant
    const mBuyer = buyerMsgs.messages.find((m) => m.sender_id === 'user-buyer-1');
    const mMerchant = buyerMsgs.messages.find((m) => m.sender_id === 'user-merchant-1');

    expect(mBuyer).toBeDefined();
    expect(mMerchant).toBeDefined();

    // Di sisi Budi:
    expect(mBuyer!.sender_id === meBuyer.id).toBe(true); // Bubble kanan (isMe)
    expect(mMerchant!.sender_id === meBuyer.id).toBe(false); // Bubble kiri (lawan)

    // Di sisi Siti:
    loginWithEmail('siti@kantin.id');
    const meMerchant = currentSession()!;
    const merchantMsgs = await api.getMessages(convId);

    const mBuyerSideMerchant = merchantMsgs.messages.find((m) => m.sender_id === 'user-buyer-1')!;
    const mMerchantSideMerchant = merchantMsgs.messages.find((m) => m.sender_id === 'user-merchant-1')!;

    expect(mBuyerSideMerchant.sender_id === meMerchant.id).toBe(false); // Bubble kiri (pesan Budi)
    expect(mMerchantSideMerchant.sender_id === meMerchant.id).toBe(true); // Bubble kanan (pesan Siti sendiri)
  });

  it('correctly evaluates getMyRoleInThread', async () => {
    const store = (await api.getStores()).find((s) => s.id === 'store-01')!;
    const conv = {
      id: 'conv-01',
      buyer_id: 'user-buyer-1',
      store_id: 'store-01',
      created_at: new Date().toISOString(),
    };

    expect(getMyRoleInThread(conv, 'user-buyer-1', store)).toBe('as_buyer');
    expect(getMyRoleInThread(conv, 'user-merchant-1', store)).toBe('as_merchant');
    expect(getMyRoleInThread(conv, 'user-admin-1', store)).toBe('none');
    expect(getMyRoleInThread(conv, null, store)).toBe('none');
  });
});
