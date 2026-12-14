import { describe, expect, it } from 'bun:test';
import {
  auth,
  hashPasswordArgon2id,
  verifyPasswordArgon2id,
} from '../../src/lib/auth.js';

describe('Unit: Better Auth & Password Hashing (Argon2id)', () => {
  it('hashPasswordArgon2id menghasilkan hash argon2id dan memverifikasi password dengan benar', async () => {
    const plain = 'SouqnaKampus2026!';
    const hash = await hashPasswordArgon2id(plain);

    expect(hash).not.toBe(plain);
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPasswordArgon2id(plain, hash)).toBe(true);
    expect(await verifyPasswordArgon2id('WrongPassword', hash)).toBe(false);
  });

  it('verifyPasswordArgon2id menolak hash kosong atau rusak tanpa throw', async () => {
    expect(await verifyPasswordArgon2id('password123', '')).toBe(false);
    expect(await verifyPasswordArgon2id('password123', 'not-a-valid-hash')).toBe(false);
  });

  it('instance auth mengkonfigurasi basePath dan API Better Auth', () => {
    expect(auth.options.basePath).toBe('/api/v1/auth');
    expect(typeof auth.handler).toBe('function');
    expect(typeof auth.api.getSession).toBe('function');
    expect(typeof auth.api.generateOpenAPISchema).toBe('function');
  });
});
