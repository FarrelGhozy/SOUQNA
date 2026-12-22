import type { Prisma } from '@prisma/client';
import { Errors } from '../../lib/errors.js';
import { chatRepository } from './chat.repository.js';

const CHAT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

export class ChatService {
  private getRetentionCutoff(): Date {
    return new Date(Date.now() - CHAT_RETENTION_MS);
  }

  private async ensureParticipant(conversationId: string, userId: string) {
    const conv = await chatRepository.findConversationWithStore(conversationId);
    if (!conv) {
      throw Errors.notFound('Obrolan tidak ditemukan.');
    }

    const isParticipant = conv.buyerId === userId || conv.store.ownerId === userId;
    if (!isParticipant) {
      throw Errors.forbidden('Akses ditolak: Anda bukan peserta obrolan ini.');
    }

    return conv;
  }

  async getConversations(userId: string) {
    const userStore = await chatRepository.findStoreByOwnerId(userId);
    const conditions: Prisma.ConversationWhereInput[] = [{ buyerId: userId }];
    if (userStore?.id) {
      conditions.push({ storeId: userStore.id });
    }

    const sevenDaysAgo = this.getRetentionCutoff();
    const conversations = await chatRepository.findUserConversations(conditions, sevenDaysAgo);
    const unreadMap = await chatRepository.findUnreadCountMap(
      conversations.map((c) => c.id),
      userId,
      sevenDaysAgo
    );

    return conversations.map((c) => {
      const latestMsg = c.messages[0];
      const ownerName =
        c.store.owner.profile?.fullName || c.store.owner.name || 'Penjual';
      const ownerAvatar =
        c.store.owner.profile?.avatarUrl || c.store.owner.image || null;
      const buyerAvatar = c.buyer.profile?.avatarUrl || c.buyer.image || null;
      const hasAnyHistory = c._count.messages > 0;

      return {
        id: c.id,
        buyer_id: c.buyerId,
        store_id: c.storeId,
        is_buyer_view: c.buyerId === userId,
        unread_count: unreadMap.get(c.id) ?? 0,
        store: {
          id: c.store.id,
          owner_id: c.store.ownerId,
          owner_name: ownerName,
          owner_avatar_url: ownerAvatar,
          name: c.store.name,
          slug: c.store.slug,
          logo_url: c.store.logoUrl,
          pickup_location: c.store.pickupLocation,
        },
        buyer: {
          id: c.buyer.id,
          full_name: c.buyer.profile?.fullName || c.buyer.name || 'Civitas UNIDA',
          avatar_url: buyerAvatar,
        },
        latest_message: latestMsg
          ? {
              body: latestMsg.body,
              sender_id: latestMsg.senderId,
              is_read: latestMsg.isRead,
              created_at: latestMsg.createdAt.toISOString(),
            }
          : hasAnyHistory
            ? {
                body: '(Pesan lampau > 7 hari telah dibersihkan)',
                sender_id: '',
                is_read: true,
                created_at: c.updatedAt.toISOString(),
              }
            : null,
        updated_at: c.updatedAt.toISOString(),
      };
    });
  }

  async startConversation(initiatorId: string, storeId: string, buyerIdParam?: string) {
    const store = await chatRepository.findStoreById(storeId);
    if (!store) {
      throw Errors.notFound('Gerai toko tidak ditemukan.');
    }

    let buyerId: string;
    if (store.ownerId === initiatorId) {
      if (!buyerIdParam) {
        throw Errors.badRequest('ID pembeli wajib disertakan saat merchant memulai obrolan.');
      }
      if (buyerIdParam === initiatorId) {
        throw Errors.badRequest('Anda tidak dapat memulai obrolan dengan akun sendiri.');
      }
      buyerId = buyerIdParam;
    } else {
      buyerId = initiatorId;
    }

    const conversation = await chatRepository.upsertConversation(buyerId, storeId);

    return {
      id: conversation.id,
      buyer_id: conversation.buyerId,
      store_id: conversation.storeId,
      is_buyer_view: conversation.buyerId === initiatorId,
      store: {
        id: conversation.store.id,
        owner_id: conversation.store.ownerId,
        name: conversation.store.name,
        slug: conversation.store.slug,
        pickup_location: conversation.store.pickupLocation,
      },
    };
  }

  async getMessages(conversationId: string, userId: string) {
    await this.ensureParticipant(conversationId, userId);

    const sevenDaysAgo = this.getRetentionCutoff();
    const messages = await chatRepository.findMessagesSince(conversationId, sevenDaysAgo);

    return messages.map((m) => ({
      id: m.id,
      sender_id: m.senderId,
      is_me: m.senderId === userId,
      body: m.body,
      is_read: m.isRead,
      created_at: m.createdAt.toISOString(),
    }));
  }

  async sendMessage(conversationId: string, userId: string, bodyText: string) {
    const trimmed = bodyText.trim();
    if (!trimmed || bodyText.length > 2000) {
      throw Errors.validation('Pesan tidak boleh kosong dan maksimal 2000 karakter.');
    }

    await this.ensureParticipant(conversationId, userId);

    const message = await chatRepository.createMessageAndTouchConversation(
      conversationId,
      userId,
      trimmed
    );

    return {
      id: message.id,
      body: message.body,
      sender_id: message.senderId,
      created_at: message.createdAt.toISOString(),
    };
  }

  async markAsRead(conversationId: string, userId: string) {
    await this.ensureParticipant(conversationId, userId);
    await chatRepository.markIncomingMessagesRead(conversationId, userId);
    return { success: true };
  }

  /**
   * Cron/Background task pembersihan pesan chat lebih dari 7 hari
   */
  async purgeOldMessages(): Promise<number> {
    const sevenDaysAgo = this.getRetentionCutoff();
    const deleteResult = await chatRepository.deleteMessagesOlderThan(sevenDaysAgo);
    return deleteResult.count;
  }
}

export const chatService = new ChatService();
