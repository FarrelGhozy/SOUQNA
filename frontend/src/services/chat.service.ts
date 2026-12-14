import type { ChatOverview, ChatUserProfile, Conversation, Message, Store } from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import { mapStoreFromBackend } from './mappers/catalog.mapper.js';
import { mapConversationFromBackend, mapMessageFromBackend } from './mappers/social.mapper.js';
import { currentSession } from '../mocks/adapter/mock-auth.js';
import { socialMock } from '../mocks/adapter/social.adapter.js';
import { catalogService } from './catalog.service.js';
import { safeStorage } from '../utils/storage.js';

type RawRec = Record<string, unknown>;
const asRec = (val: unknown): RawRec => (val && typeof val === 'object' ? (val as RawRec) : {});

export const chatService = {
  async getConversations(): Promise<Conversation[]> {
    if (isMockActive()) return socialMock.getConversations();
    const { data } = await http.get('/conversations');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapConversationFromBackend);
  },

  async getOrCreateConversation(storeId: string): Promise<Conversation> {
    if (isMockActive()) return socialMock.getOrCreateConversation(storeId);
    const { data } = await http.post('/conversations', { store_id: storeId });
    return mapConversationFromBackend(data.data);
  },

  async getOrCreateConversationForOrder(storeId: string, buyerId: string): Promise<Conversation> {
    if (isMockActive()) return socialMock.getOrCreateConversationForOrder(storeId, buyerId);
    const { data } = await http.post('/conversations', {
      store_id: storeId,
      buyer_id: buyerId,
    });
    return mapConversationFromBackend(data.data);
  },

  async getMessages(convId: string): Promise<{ messages: Message[]; hidden: number }> {
    if (isMockActive()) return socialMock.getMessages(convId);
    const { data } = await http.get(`/conversations/${convId}/messages`);
    const rows = Array.isArray(data.data) ? data.data : [];
    const messages = rows.map((m: unknown) => mapMessageFromBackend(m, convId));
    return { messages, hidden: 0 };
  },

  async sendMessage(convId: string, body: string): Promise<Message> {
    if (isMockActive()) return socialMock.sendMessage(convId, body);
    const { data } = await http.post(`/conversations/${convId}/messages`, { body });
    return mapMessageFromBackend(data.data, convId);
  },

  markConversationAsRead(convId: string): void {
    if (isMockActive()) {
      socialMock.markConversationAsRead(convId);
      return;
    }
    const me = currentSession();
    if (!me) return;
    http.post(`/conversations/${convId}/read`).catch(() => {});
    safeStorage.setItem(`souqna:chat_read:${convId}:${me.id}`, new Date().toISOString());
  },

  async getChatOverview(): Promise<ChatOverview> {
    if (isMockActive()) return socialMock.getChatOverview();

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

    const { data } = await http.get('/conversations');
    const rawRows = Array.isArray(data.data) ? data.data : [];

    const conversations: Conversation[] = [];
    const storesMap: Record<string, Store> = {};
    const usersMap: Record<string, ChatUserProfile> = {};
    const lastMessages: Record<string, Message> = {};
    const unreadCounts: Record<string, number> = {};
    let totalUnread = 0;

    const activeStores = await catalogService.getStores().catch(() => []);
    for (const s of activeStores) storesMap[s.id] = s;

    for (const rawRow of rawRows) {
      const row = asRec(rawRow);
      const conv = mapConversationFromBackend(row);
      conversations.push(conv);

      if (row.store && typeof row.store === 'object') {
        const mappedStore = mapStoreFromBackend(row.store);
        if (mappedStore.id && !storesMap[mappedStore.id]) {
          storesMap[mappedStore.id] = mappedStore;
        }
      }

      const buyerRec = asRec(row.buyer);
      if (buyerRec.id) {
        usersMap[String(buyerRec.id)] = {
          full_name: String(buyerRec.full_name ?? 'Civitas UNIDA'),
          avatar_url: buyerRec.avatar_url ? String(buyerRec.avatar_url) : undefined,
        };
      }

      if (row.latest_message && typeof row.latest_message === 'object') {
        const lm = asRec(row.latest_message);
        if (lm.body) {
          lastMessages[conv.id] = {
            id: `lm-${conv.id}`,
            conversation_id: conv.id,
            sender_id: String(lm.sender_id ?? ''),
            body: String(lm.body),
            created_at: String(lm.created_at ?? conv.created_at),
          };
        }
      }

      const unread = Number(row.unread_count ?? 0);
      unreadCounts[conv.id] = unread;
      totalUnread += unread;
    }

    return {
      conversations,
      stores: storesMap,
      users: usersMap,
      lastMessages,
      unreadCounts,
      totalUnread,
    };
  },
};
