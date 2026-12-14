import { describe, expect, it } from 'bun:test';
import { env, parsePort, resolveBetterAuthSecret } from '../../src/config/env.js';

describe('Unit Test: Backend Environment Config (Fail-Fast)', () => {
  it('parsePort mengembalikan nilai integer valid atau melempar error untuk port rusak', () => {
    expect(parsePort(undefined)).toBe(3000);
    expect(parsePort('8080')).toBe(8080);
    expect(() => parsePort('0')).toThrow('PORT tidak valid');
    expect(() => parsePort('70000')).toThrow('PORT tidak valid');
    expect(() => parsePort('abc')).toThrow('PORT tidak valid');
  });

  it('resolveBetterAuthSecret melempar error pada non-test jika kosong, placeholder, atau < 32 karakter', () => {
    expect(() => resolveBetterAuthSecret('', false)).toThrow('BETTER_AUTH_SECRET');
    expect(() =>
      resolveBetterAuthSecret('replace_with_at_least_32_characters_random_secret_key', false)
    ).toThrow('BETTER_AUTH_SECRET');
    expect(() => resolveBetterAuthSecret('short_secret', false)).toThrow('BETTER_AUTH_SECRET');

    const validSecret = 'a'.repeat(32);
    expect(resolveBetterAuthSecret(validSecret, false)).toBe(validSecret);
    expect(resolveBetterAuthSecret('', true).length).toBeGreaterThanOrEqual(32);
  });

  it('env aktif di lingkungan test terisi dengan nilai aman', () => {
    expect(env.IS_TEST).toBe(true);
    expect(env.PORT).toBeGreaterThan(0);
    expect(env.BETTER_AUTH_SECRET.length).toBeGreaterThanOrEqual(32);
    expect(env.DATABASE_URL.startsWith('mysql://')).toBe(true);
  });
});
