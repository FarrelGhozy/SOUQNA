import { describe, expect, it } from 'bun:test';
import { app } from '../../src/app.js';
import {
  buildMobileRedirectUrl,
  resolveSafeMobileCallback,
} from '../../src/modules/mobile/mobile-oauth.routes.js';

describe('Mobile OAuth Bridge', () => {
  it('hanya mengizinkan scheme souqna://auth/callback (mencegah open redirect)', () => {
    expect(resolveSafeMobileCallback(undefined)).toBe('souqna://auth/callback');
    expect(resolveSafeMobileCallback('https://evil.example/steal')).toBe('souqna://auth/callback');
    expect(resolveSafeMobileCallback('javascript:alert(1)')).toBe('souqna://auth/callback');
    expect(resolveSafeMobileCallback('souqna://auth/callback')).toBe('souqna://auth/callback');
  });

  it('membangun redirect URL mobile dengan query param token atau error', () => {
    expect(buildMobileRedirectUrl('souqna://auth/callback', { token: 'abc.123' })).toBe(
      'souqna://auth/callback?token=abc.123'
    );
    expect(buildMobileRedirectUrl('souqna://auth/callback', { error: 'oauth' })).toBe(
      'souqna://auth/callback?error=oauth'
    );
  });

  it('GET /api/v1/mobile/oauth-callback redirect ke ?error=oauth jika tanpa cookie sesi', async () => {
    const res = await app.handle(
      new Request('http://localhost:3000/api/v1/mobile/oauth-callback')
    );
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('souqna://auth/callback?error=oauth');
  });
});
