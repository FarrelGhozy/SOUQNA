import { describe, expect, it } from 'bun:test';
import {
  hashPassword,
  verifyPassword,
  hashRefreshToken,
  generateRefreshTokenString,
  signAccessToken,
  verifyAccessToken,
  type JwtUserPayload,
} from '../../src/utils/auth-crypto.js';

describe('Unit Test: Auth Cryptography & Token Helpers', () => {
  describe('Argon2id Password Hashing', () => {
    it('menghasilkan hash password Argon2id yang valid dan dapat diverifikasi', async () => {
      const plain = 'RahasiaUNIDA123!';
      const hash = await hashPassword(plain);

      expect(hash).toBeDefined();
      expect(hash.startsWith('$argon2id$')).toBe(true);

      const isValid = await verifyPassword(plain, hash);
      expect(isValid).toBe(true);

      const isInvalid = await verifyPassword('PasswordSalah', hash);
      expect(isInvalid).toBe(false);
    });
  });

  describe('Refresh Token Generators & Hashing', () => {
    it('membuat string refresh token acak dan unik', () => {
      const token1 = generateRefreshTokenString();
      const token2 = generateRefreshTokenString();

      expect(token1).toBeDefined();
      expect(token2).toBeDefined();
      expect(token1).not.toBe(token2);
    });

    it('menghasilkan hash SHA-256 yang konsisten untuk refresh token', () => {
      const rawToken = 'sample-refresh-token-xyz';
      const hash1 = hashRefreshToken(rawToken);
      const hash2 = hashRefreshToken(rawToken);

      expect(hash1).toBe(hash2);
      expect(hash1.length).toBe(64); // SHA-256 hex 64 chars
    });
  });

  describe('JWT Access Token Signing & Verification', () => {
    it('menandatangani JWT dengan claim user dan memverifikasinya kembali', async () => {
      const payload: JwtUserPayload = {
        sub: 'usr-demo-123',
        email: 'budi@kampus.ac.id',
        roles: ['buyer'],
        has_store: false,
      };

      const token = await signAccessToken(payload);
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3);

      const decoded = await verifyAccessToken(token);
      expect(decoded).not.toBeNull();
      expect(decoded?.sub).toBe('usr-demo-123');
      expect(decoded?.email).toBe('budi@kampus.ac.id');
      expect(decoded?.roles).toEqual(['buyer']);
      expect(decoded?.has_store).toBe(false);
    });

    it('mengembalikan null jika token rusak atau tidak valid', async () => {
      const invalidToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalidpayload.invalidsignature';
      const decoded = await verifyAccessToken(invalidToken);
      expect(decoded).toBeNull();
    });
  });
});
