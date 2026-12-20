import type { AxiosResponse } from 'axios';
import type { MockUser } from '../types/index.js';
import { cartService } from './cart.service.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import { tokenStorage } from './http/token-storage.js';
import { mapUserFromBackend } from './mappers/auth.mapper.js';
import { authMock } from '../mocks/adapter/auth.adapter.js';
import {
  currentSession,
  isSellerMode as readSellerMode,
  loginAs as mockLoginAs,
  logout as clearMockSession,
  setSellerMode as writeSellerMode,
  setSessionUser,
} from '../mocks/adapter/mock-auth.js';

function extractSessionToken(res: AxiosResponse): string | undefined {
  const headers = res.headers as Record<string, unknown> | undefined;
  const headerToken =
    typeof (headers as { get?: (name: string) => unknown } | undefined)?.get === 'function'
      ? (headers as { get: (name: string) => unknown }).get('set-auth-token')
      : (headers?.['set-auth-token'] ?? headers?.['Set-Auth-Token']);
  const bodyToken = (res.data as { token?: unknown } | undefined)?.token;
  const candidate = headerToken ?? bodyToken;
  return typeof candidate === 'string' && candidate.trim().length > 0 ? candidate.trim() : undefined;
}

export const authService = {
  async login(email: string, password = 'password123'): Promise<MockUser> {
    if (isMockActive()) return authMock.login(email, password);

    const normalizedEmail = email.trim().toLowerCase();
    const res = await http.post('/auth/sign-in/email', {
      email: normalizedEmail,
      password,
    });
    const token = extractSessionToken(res);
    if (token) {
      tokenStorage.saveTokens(token);
    }

    await cartService.mergeGuestCartToServer();
    const me = await this.getMe();
    if (me) return me;

    const fallback = mapUserFromBackend((res.data as { user?: unknown })?.user ?? res.data);
    setSessionUser(fallback, token ? { accessToken: token } : undefined);
    return fallback;
  },

  async register(name: string, email: string, password = 'password123'): Promise<MockUser> {
    if (isMockActive()) return authMock.register(name, email, password);

    const res = await http.post('/auth/sign-up/email', {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
    });
    const token = extractSessionToken(res);
    if (token) {
      tokenStorage.saveTokens(token);
    }

    await cartService.mergeGuestCartToServer();
    const me = await this.getMe();
    if (me) return me;

    const fallback = mapUserFromBackend((res.data as { user?: unknown })?.user ?? res.data);
    setSessionUser(fallback, token ? { accessToken: token } : undefined);
    return fallback;
  },

  async loginWithGoogle(idToken: string): Promise<MockUser> {
    if (isMockActive()) return authMock.loginWithGoogle();

    const res = await http.post('/auth/sign-in/social', {
      provider: 'google',
      idToken: { token: idToken },
    });
    const token = extractSessionToken(res);
    if (token) {
      tokenStorage.saveTokens(token);
    }

    await cartService.mergeGuestCartToServer();
    const me = await this.getMe();
    if (me) return me;

    const fallback = mapUserFromBackend((res.data as { user?: unknown })?.user ?? res.data);
    setSessionUser(fallback, token ? { accessToken: token } : undefined);
    return fallback;
  },

  async startGoogleOAuth(redirectPath = '/'): Promise<void> {
    if (isMockActive()) {
      throw new Error('Login Google OAuth hanya tersedia pada mode backend nyata.');
    }
    if (typeof window === 'undefined') {
      throw new Error('Login Google OAuth hanya dapat dijalankan di browser.');
    }

    const safePath =
      redirectPath.startsWith('/') && !redirectPath.startsWith('//') ? redirectPath : '/';
    const callbackURL = `${window.location.origin}${safePath}`;
    const errorCallbackURL = `${window.location.origin}/login?error=oauth`;

    const res = await http.post('/auth/sign-in/social', {
      provider: 'google',
      callbackURL,
      errorCallbackURL,
      disableRedirect: true,
    });

    const redirectUrl = (res.data as { url?: unknown } | undefined)?.url;
    if (typeof redirectUrl !== 'string' || !/^https?:\/\//i.test(redirectUrl)) {
      throw new Error('Server tidak mengembalikan URL otorisasi Google yang valid.');
    }

    window.location.assign(redirectUrl);
  },

  async forgotPassword(
    email: string
  ): Promise<{ ok: boolean; message: string; debug_token?: string }> {
    if (isMockActive()) return authMock.forgotPassword(email);

    const redirectTo =
      typeof window !== 'undefined'
        ? `${window.location.origin}/reset-password`
        : 'http://localhost:5173/reset-password';

    await http.post('/auth/request-password-reset', {
      email: email.trim().toLowerCase(),
      redirectTo,
    });

    return {
      ok: true,
      message:
        'Jika alamat email terdaftar dalam sistem, instruksi pemulihan kata sandi telah diproses.',
    };
  },

  async resetPassword(token: string, newPassword: string): Promise<{ ok: boolean; message: string }> {
    if (isMockActive()) return authMock.resetPassword(token, newPassword);

    await http.post('/auth/reset-password', {
      token: token.trim(),
      newPassword,
    });
    return {
      ok: true,
      message: 'Kata sandi berhasil diatur ulang. Silakan masuk dengan kata sandi baru Anda.',
    };
  },

  async logout(): Promise<void> {
    if (!isMockActive()) {
      await http.post('/auth/sign-out', {}).catch(() => {});
    }
    clearMockSession();
  },

  async getMe(): Promise<MockUser | null> {
    if (isMockActive()) return authMock.getMe();
    try {
      if (!tokenStorage.getAccessToken()) {
        const sessionRes = await http.get('/auth/get-session');
        const sessionPayload = sessionRes.data as {
          session?: { token?: unknown } | null;
          user?: unknown;
        } | null;
        if (!sessionPayload?.user) {
          if (currentSession()) clearMockSession();
          return null;
        }
        const sessionToken =
          extractSessionToken(sessionRes) ??
          (typeof sessionPayload.session?.token === 'string' &&
          sessionPayload.session.token.trim().length > 0
            ? sessionPayload.session.token.trim()
            : undefined);
        if (sessionToken) {
          tokenStorage.saveTokens(sessionToken);
        }
        await cartService.mergeGuestCartToServer();
      }
      const { data } = await http.get('/me');
      if (data.data) {
        const user = mapUserFromBackend(data.data);
        setSessionUser(user);
        return user;
      }
      return null;
    } catch {
      if (currentSession() || tokenStorage.getAccessToken()) {
        clearMockSession();
      }
      return null;
    }
  },

  async updateMe(patch: {
    full_name?: string;
    phone?: string;
    default_location?: string;
    avatar_url?: string;
  }): Promise<MockUser> {
    if (isMockActive()) return authMock.updateMe(patch);
    const { data } = await http.patch('/me', patch);
    const updatedProfile = data.data ?? {};
    const current = await this.getMe();
    if (current) {
      const merged = mapUserFromBackend({ ...current, profile: updatedProfile });
      setSessionUser(merged);
      return merged;
    }
    const fallback = mapUserFromBackend(updatedProfile);
    setSessionUser(fallback);
    return fallback;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    if (isMockActive()) return;
    const res = await http.post('/auth/change-password', {
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    const newToken = extractSessionToken(res);
    if (newToken) {
      tokenStorage.saveTokens(newToken);
    }
  },

  getCachedUser(): MockUser | null {
    return currentSession();
  },

  setCachedUser(user: MockUser): void {
    setSessionUser(user);
  },

  loginAs(role: MockUser['role']): MockUser {
    if (!isMockActive()) {
      throw new Error('Akun demo cepat hanya tersedia pada mode mock.');
    }
    return mockLoginAs(role);
  },

  getSellerMode(): boolean {
    return readSellerMode();
  },

  setSellerMode(active: boolean): void {
    writeSellerMode(active);
  },
};
