import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { chatService } from '../../src/modules/chat/chat.service.js';
import { readJson, signInTestUser, signUpTestUser, type ApiEnvelope } from '../helpers/auth.js';

describe('Integration Test: Chat Messaging & 7-Day Auto-Purge API', () => {
  let buyerToken = '';
  let strangerToken = '';
  let buyerId = '';
  let storeId = '';
  let conversationId = '';

  beforeAll(async () => {
    // 1. Buyer (Budi)
    const buyerAuth = await signInTestUser(app, 'budi@kampus.ac.id', 'password123');
    buyerToken = buyerAuth.token;
    buyerId = buyerAuth.user.id;

    // 2. Stranger (Pengguna baru)
    const strangerEmail = `stranger_chat_${Date.now()}@unida.gontor.ac.id`;
    const strangerAuth = await signUpTestUser(app, {
      email: strangerEmail,
      password: 'Password123!',
      name: 'Stranger Chat User',
    });
    strangerToken = strangerAuth.token;

    // 3. Ambil gerai toko aktif yang bukan milik Budi
    const store = await prisma.store.findFirst({
      where: { owner: { email: 'siti@kantin.id' } },
    });
    if (store) {
      storeId = store.id;
    }
  });

  it('POST /api/v1/conversations memulai thread obrolan baru antara pembeli dan toko', async () => {
    expect(storeId).toBeDefined();

    const res = await app.handle(
      new Request('http://localhost/api/v1/conversations', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${buyerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ store_id: storeId }),
      })
    );

    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<{ id: string }>>(res);
    expect(json.success).toBe(true);
    expect(json.data.id).toBeDefined();
    conversationId = json.data.id;
  });

  it('POST /api/v1/conversations/:id/messages mengirim pesan obrolan', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${buyerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ body: 'Assalamu alaikum, apakah menu ini masih ready?' }),
      })
    );

    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<{ body: string }>>(res);
    expect(json.success).toBe(true);
    expect(json.data.body).toContain('Assalamu alaikum');
  });

  it('GET /api/v1/conversations/:id/messages mengambil riwayat pesan', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/conversations/${conversationId}/messages`, {
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
    );

    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<Array<{ body: string }>>>(res);
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(1);
  });

  it('Anti-IDOR: Pengguna asing dilarang membaca atau mengirim pesan ke obrolan', async () => {
    // Upaya baca
    const readRes = await app.handle(
      new Request(`http://localhost/api/v1/conversations/${conversationId}/messages`, {
        headers: { Authorization: `Bearer ${strangerToken}` },
      })
    );
    expect(readRes.status).toBe(403);

    // Upaya kirim
    const sendRes = await app.handle(
      new Request(`http://localhost/api/v1/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${strangerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ body: 'Pesan penyusup' }),
      })
    );
    expect(sendRes.status).toBe(403);
  });

  it('Auto-Purge 7 Hari: Pesan > 7 hari otomatis tidak terambil dan dihapus oleh purgeOldMessages()', async () => {
    // 1. Masukkan pesan simulasi yang dibuat 8 hari yang lalu
    const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    const oldMessage = await prisma.message.create({
      data: {
        conversationId,
        senderId: buyerId,
        body: 'Pesan kedaluwarsa 8 hari lalu',
        createdAt: eightDaysAgo,
      },
    });

    // 2. Query endpoint: pesan kedaluwarsa tidak boleh muncul di API (difilter <= 7 hari)
    const res = await app.handle(
      new Request(`http://localhost/api/v1/conversations/${conversationId}/messages`, {
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
    );
    const json = await readJson<ApiEnvelope<Array<{ body: string }>>>(res);
    const bodies = json.data.map((m) => m.body);
    expect(bodies).not.toContain('Pesan kedaluwarsa 8 hari lalu');

    // 3. Jalankan scheduler job purge
    const purgedCount = await chatService.purgeOldMessages();
    expect(purgedCount).toBeGreaterThanOrEqual(1);

    // 4. Pastikan pesan benar-benar terhapus permanen dari database
    const checkDb = await prisma.message.findUnique({
      where: { id: oldMessage.id },
    });
    expect(checkDb).toBeNull();
  });
});
