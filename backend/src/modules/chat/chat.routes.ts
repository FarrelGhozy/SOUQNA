import { Elysia } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/response.js';
import {
  conversationIdParamSchema,
  sendMessageSchema,
  startConversationSchema,
} from './chat.schema.js';
import { chatService } from './chat.service.js';

export const chatRoutes = new Elysia({ prefix: '/conversations' })
  .use(authContext)
  .get(
    '/',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await chatService.getConversations(authed.id);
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
    '/',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const data = await chatService.startConversation(authed.id, body.store_id, body.buyer_id);
      return ok(data, 'Obrolan berhasil dimulai.');
    },
    {
      ...startConversationSchema,
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Memulai obrolan baru antara pembeli dan gerai toko',
      },
    }
  )
  .post(
    '/:id/read',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const data = await chatService.markAsRead(params.id, authed.id);
      return ok(data, 'Pesan ditandai telah dibaca.');
    },
    {
      ...conversationIdParamSchema,
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Menandai seluruh pesan dari lawan bicara telah dibaca',
      },
    }
  )
  .get(
    '/:id/messages',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const data = await chatService.getMessages(params.id, authed.id);
      return ok(data, 'Pesan obrolan berhasil dimuat.');
    },
    {
      ...conversationIdParamSchema,
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Mengambil pesan obrolan (otomatis menyaring pesan > 7 hari)',
      },
    }
  )
  .post(
    '/:id/messages',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const data = await chatService.sendMessage(params.id, authed.id, body.body);
      return ok(data, 'Pesan berhasil dikirim.');
    },
    {
      ...sendMessageSchema,
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Mengirim pesan baru dalam obrolan',
      },
    }
  );
