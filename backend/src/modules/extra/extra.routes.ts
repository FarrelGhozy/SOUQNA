import { Elysia, t } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { extraService } from './extra.service.js';
import { ok } from '../../utils/response.js';

export const extraRoutes = new Elysia()
  .use(authContext)

  // 1. Wishlist
  .get(
    '/wishlist',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await extraService.getWishlist(authed.id);
      return ok(data, 'Daftar wishlist berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Mengambil daftar produk wishlist pengguna',
      },
    }
  )
  .post(
    '/wishlist/:productId',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await extraService.addToWishlist(authed.id, params.productId);
      return ok(result, 'Produk berhasil ditambahkan ke wishlist.');
    },
    {
      params: t.Object({
        productId: t.String(),
      }),
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Menambahkan produk ke wishlist',
      },
    }
  )
  .delete(
    '/wishlist/:productId',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await extraService.removeFromWishlist(authed.id, params.productId);
      return ok(result, 'Produk berhasil dihapus dari wishlist.');
    },
    {
      params: t.Object({
        productId: t.String(),
      }),
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Menghapus produk dari wishlist',
      },
    }
  )

  // 2. Reviews
  .post(
    '/order-items/:id/review',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const result = await extraService.createReview(
        authed.id,
        params.id,
        body.rating,
        body.review_text
      );
      return ok(result, 'Ulasan berhasil disimpan. Terima kasih atas masukan Anda.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        rating: t.Number({ minimum: 1, maximum: 5 }),
        review_text: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Memberikan rating & ulasan untuk item pesanan selesai',
      },
    }
  )

  // 3. Chat & Conversations
  .get(
    '/conversations',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await extraService.getConversations(authed.id);
      return ok(data, 'Daftar obrolan berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Mengambil thread obrolan aktif pengguna (sebagai pembeli atau gerai toko)',
      },
    }
  )
  .post(
    '/conversations',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const data = await extraService.startConversation(authed.id, body.store_id, body.buyer_id);
      return ok(data, 'Obrolan berhasil dimulai.');
    },
    {
      body: t.Object({
        store_id: t.String(),
        buyer_id: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Memulai obrolan baru antara pembeli dan gerai toko',
      },
    }
  )
  .post(
    '/conversations/:id/read',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const data = await extraService.markAsRead(params.id, authed.id);
      return ok(data, 'Pesan ditandai telah dibaca.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Menandai seluruh pesan dari lawan bicara telah dibaca',
      },
    }
  )
  .get(
    '/conversations/:id/messages',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const data = await extraService.getMessages(params.id, authed.id);
      return ok(data, 'Pesan obrolan berhasil dimuat.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Mengambil pesan obrolan (otomatis menyaring pesan > 7 hari)',
      },
    }
  )
  .post(
    '/conversations/:id/messages',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const data = await extraService.sendMessage(params.id, authed.id, body.body);
      return ok(data, 'Pesan berhasil dikirim.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        body: t.String({ minLength: 1, maxLength: 2000 }),
      }),
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Mengirim pesan baru dalam obrolan',
      },
    }
  );
