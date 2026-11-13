import { describe, expect, it } from 'bun:test';
import { api } from '../lib/api-client.js';
import { loginAs, logout } from '../lib/mock-auth.js';

describe('Chat & Floating Widget Logic', () => {
  it('rejects conversation access when unauthenticated', async () => {
    logout();
    expect(api.getConversations()).rejects.toThrow('Wajib login');
  });

  it('loads chat overview with stores and last messages for logged in buyer', async () => {
    loginAs('buyer');
    const overview = await api.getChatOverview();
    expect(overview.conversations.length).toBeGreaterThan(0);
    expect(overview.stores['store-01']).toBeDefined();
    expect(overview.stores['store-01'].name).toBe('Kantin Berkah Jaya');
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
});
