import type { MockUser } from '../types/index.js';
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

export const authService = {
  async login(email: string, password = 'password123'): Promise<MockUser> {
    if (isMockActive()) return authMock.login(email, password);
    const { data } = await http.post('/auth/login', { email, password });
    const payload = data.data ?? {};
    const user = mapUserFromBackend(payload.user, payload.profile);
    setSessionUser(user, {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
    });
    return user;
  },

  async register(name: string, email: string, password = 'password123'): Promise<MockUser> {
    if (isMockActive()) return authMock.register(name, email, password);
    const { data } = await http.post('/auth/register', {
      full_name: name,
      email,
      password,
    });
    const payload = data.data ?? {};
    const user = mapUserFromBackend(payload.user, payload.profile);
    setSessionUser(user, {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
    });
    return user;
  },

  async loginWithGoogle(idToken: string): Promise<MockUser> {
    if (isMockActive()) return authMock.loginWithGoogle();
    const { data } = await http.post('/auth/google', { id_token: idToken });
    const payload = data.data ?? {};
    const user = mapUserFromBackend(payload.user, payload.profile);
    setSessionUser(user, {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
    });
    return user;
  },

  async forgotPassword(
    email: string
  ): Promise<{ ok: boolean; message: string; debug_token?: string }> {
    if (isMockActive()) return authMock.forgotPassword(email);
    const { data } = await http.post('/auth/forgot-password', { email });
    return {
      ok: true,
      message: data.message || 'Tautan pemulihan kata sandi telah dikirimkan.',
    };
  },

  async resetPassword(token: string, newPassword: string): Promise<{ ok: boolean; message: string }> {
    if (isMockActive()) return authMock.resetPassword(token, newPassword);
    const { data } = await http.post('/auth/reset-password', {
      token,
      new_password: newPassword,
    });
    return {
      ok: true,
      message: data.message || 'Kata sandi berhasil diatur ulang.',
    };
  },

  async logout(): Promise<void> {
    if (!isMockActive()) {
      const refreshToken = tokenStorage.getRefreshToken();
      await http.post('/auth/logout', refreshToken ? { refresh_token: refreshToken } : {}).catch(() => {});
    }
    clearMockSession();
  },

  async getMe(): Promise<MockUser | null> {
    if (isMockActive()) return authMock.getMe();
    try {
      const { data } = await http.get('/me');
      if (data.data) {
        const user = mapUserFromBackend(data.data);
        setSessionUser(user);
        return user;
      }
      return null;
    } catch {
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
    await http.put('/me/password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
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
