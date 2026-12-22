import { describe, expect, it } from 'bun:test';
import { getMyRoleInThread, resolveCounterpart } from '../features/chat/utils/chat-helpers.js';
import { currentSession, loginAs, loginWithEmail, logout } from '../mocks/adapter/mock-auth.js';
import { catalogService } from '../services/catalog.service.js';
import { chatService } from '../services/chat.service.js';
import { mapOrderFromBackend } from '../services/mappers/order.mapper.js';
import { buildWhatsAppUrl } from '../utils/format.js';

describe('Chat & Floating Widget Logic', () => {
  it('rejects conversation access when unauthenticated', async () => {
    logout();
    await expect(chatService.getConversations()).rejects.toThrow('Wajib login');
  });

  it('loads chat overview with stores, users, and last messages for logged in buyer', async () => {
    loginAs('buyer');
    const overview = await chatService.getChatOverview();
    expect(overview.conversations.length).toBeGreaterThan(0);
    expect(overview.stores['store-01']).toBeDefined();
    expect(overview.stores['store-01'].name).toBe('Kantin Sehat & Halal UNIDA Gontor');

    expect(overview.users).toBeDefined();
    expect(overview.users['user-buyer-1']?.full_name).toBe('Budi Pembeli');
    expect(overview.users['user-merchant-1']?.full_name).toBe('Siti Kantin');
    expect(typeof overview.totalUnread).toBe('number');
  });

  it('allows sending message and updates last message preview', async () => {
    loginAs('buyer');
    const convs = await chatService.getConversations();
    const convId = convs[0].id;

    const testMsg = 'Halo penjual, apakah stok menu ini masih ada?';
    const sent = await chatService.sendMessage(convId, testMsg);
    expect(sent.body).toBe(testMsg);

    const msgs = await chatService.getMessages(convId);
    expect(msgs.messages.some((m) => m.body === testMsg)).toBe(true);

    const overview = await chatService.getChatOverview();
    expect(overview.lastMessages[convId]?.body).toBe(testMsg);
  });

  it('marks conversation as read without errors', async () => {
    loginAs('buyer');
    const convs = await chatService.getConversations();
    const convId = convs[0].id;
    expect(() => chatService.markConversationAsRead(convId)).not.toThrow();
  });

  it('differentiates display name per role: Store name for buyer vs Buyer name for merchant', async () => {
    loginWithEmail('budi@kampus.ac.id');
    const meBuyer = currentSession();
    expect(meBuyer?.id).toBe('user-buyer-1');

    const buyerOverview = await chatService.getChatOverview();
    const conv01 = buyerOverview.conversations.find((c) => c.id === 'conv-01')!;
    expect(conv01).toBeDefined();

    const buyerStore = buyerOverview.stores[conv01.store_id];
    const buyerCtx = resolveCounterpart(conv01, meBuyer, buyerStore, buyerOverview.users);

    expect(buyerCtx.role).toBe('as_buyer');
    expect(buyerCtx.title).toBe('Kantin Sehat & Halal UNIDA Gontor');
    expect(buyerCtx.subtitle).toContain('Siti Kantin');

    loginWithEmail('siti@kantin.id');
    const meMerchant = currentSession();
    expect(meMerchant?.id).toBe('user-merchant-1');

    const merchantOverview = await chatService.getChatOverview();
    const merchantStore = merchantOverview.stores[conv01.store_id];
    const merchantCtx = resolveCounterpart(conv01, meMerchant, merchantStore, merchantOverview.users);

    expect(merchantCtx.role).toBe('as_merchant');
    expect(merchantCtx.title).toBe('Budi Pembeli');
    expect(merchantCtx.subtitle).toBe('Pembeli · Untuk toko: Kantin Sehat & Halal UNIDA Gontor');
    expect(merchantCtx.title).not.toBe('Kantin Sehat & Halal UNIDA Gontor');
  });

  it('prevents self-chat in getOrCreateConversation when merchant chats own store', async () => {
    loginWithEmail('siti@kantin.id');
    await expect(chatService.getOrCreateConversation('store-01')).rejects.toThrow(
      'Tidak bisa chat toko sendiri.'
    );
  });

  it('allows merchant to resolve conversation for order via getOrCreateConversationForOrder', async () => {
    loginWithEmail('siti@kantin.id');
    const conv = await chatService.getOrCreateConversationForOrder('store-01', 'user-buyer-1');
    expect(conv.id).toBe('conv-01');
    expect(conv.buyer_id).toBe('user-buyer-1');
    expect(conv.store_id).toBe('store-01');
  });

  it('rejects unauthorized user trying to create/access order conversation', async () => {
    loginWithEmail('budi@kampus.ac.id');
    await expect(
      chatService.getOrCreateConversationForOrder('store-02', 'user-merchant-2')
    ).rejects.toThrow();
  });

  it('correctly determines bubble alignment with isMe logic on both sides', async () => {
    const convId = 'conv-01';
    loginWithEmail('budi@kampus.ac.id');
    const meBuyer = currentSession()!;
    const buyerMsgs = await chatService.getMessages(convId);

    const mBuyer = buyerMsgs.messages.find((m) => m.sender_id === 'user-buyer-1');
    const mMerchant = buyerMsgs.messages.find((m) => m.sender_id === 'user-merchant-1');

    expect(mBuyer).toBeDefined();
    expect(mMerchant).toBeDefined();

    expect(mBuyer!.sender_id === meBuyer.id).toBe(true);
    expect(mMerchant!.sender_id === meBuyer.id).toBe(false);

    loginWithEmail('siti@kantin.id');
    const meMerchant = currentSession()!;
    const merchantMsgs = await chatService.getMessages(convId);

    const mBuyerSideMerchant = merchantMsgs.messages.find((m) => m.sender_id === 'user-buyer-1')!;
    const mMerchantSideMerchant = merchantMsgs.messages.find((m) => m.sender_id === 'user-merchant-1')!;

    expect(mBuyerSideMerchant.sender_id === meMerchant.id).toBe(false);
    expect(mMerchantSideMerchant.sender_id === meMerchant.id).toBe(true);
  });

  it('correctly evaluates getMyRoleInThread', async () => {
    const store = (await catalogService.getStores()).find((s) => s.id === 'store-01')!;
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

  it('resolves merchant role and buyer name in real mode when store.owner_id is empty', () => {
    const storeWithoutOwner = {
      id: 'store-01',
      owner_id: '',
      name: 'Kantin Sehat',
      slug: 'kantin-sehat',
      description: '',
      pickup_location: 'Area Kantin',
      delivery_available: true,
      delivery_fee: 3000,
      status: 'active' as const,
    };
    const convMerchant = {
      id: 'conv-real-1',
      buyer_id: 'user-buyer-1',
      store_id: 'store-01',
      created_at: new Date().toISOString(),
      is_buyer_view: false,
    };
    const ctx = resolveCounterpart(convMerchant, 'user-merchant-1', storeWithoutOwner, {
      'user-buyer-1': { full_name: 'Budi Pembeli' },
    });
    expect(ctx.role).toBe('as_merchant');
    expect(ctx.title).toBe('Budi Pembeli');
    expect(ctx.subtitle).toBe('Pembeli · Untuk toko: Kantin Sehat');

    const convByStoreId = {
      id: 'conv-real-2',
      buyer_id: 'user-buyer-1',
      store_id: 'store-01',
      created_at: new Date().toISOString(),
    };
    expect(
      getMyRoleInThread(
        convByStoreId,
        { id: 'user-merchant-1', hasStore: true, store_id: 'store-01' },
        storeWithoutOwner
      )
    ).toBe('as_merchant');
  });

  it('maps buyer_name and buyer_phone and builds safe WhatsApp URL', () => {
    const mapped = mapOrderFromBackend({
      id: 'ord-test-1',
      store_id: 'store-01',
      buyer_id: 'user-buyer-1',
      buyer_name: 'Ahmad Fauzi',
      buyer_phone: '0812-3456-7890',
      status: 'PENDING_MERCHANT_CONFIRMATION',
      payment_status: 'UNPAID',
      delivery_method: 'PICKUP',
      subtotal: 15000,
      grand_total: 15000,
    });
    expect(mapped.buyer_name_snapshot).toBe('Ahmad Fauzi');
    expect(mapped.buyer_phone_snapshot).toBe('0812-3456-7890');
    expect(buildWhatsAppUrl('0812-3456-7890')).toBe('https://wa.me/6281234567890');
    expect(buildWhatsAppUrl('abc')).toBeNull();

    const mappedPlaceholder = mapOrderFromBackend({
      id: 'ord-test-2',
      store_id: 'store-01',
      buyer_id: 'user-buyer-2',
      buyer_name: 'Farrel Afif',
      buyer_phone: '-',
      status: 'COMPLETED',
      payment_status: 'PAID',
      delivery_method: 'PICKUP',
      subtotal: 9000,
      grand_total: 9000,
    });
    expect(mappedPlaceholder.buyer_phone_snapshot).toBeUndefined();
  });
});
