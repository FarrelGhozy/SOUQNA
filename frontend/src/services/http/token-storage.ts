import { safeStorage } from '../../utils/storage.js';

const ACCESS_TOKEN_KEY = 'souqna:access_token';
const REFRESH_TOKEN_KEY = 'souqna:refresh_token';

export const tokenStorage = {
  getAccessToken(): string | null {
    return safeStorage.getItem(ACCESS_TOKEN_KEY);
  },

  getRefreshToken(): string | null {
    return safeStorage.getItem(REFRESH_TOKEN_KEY);
  },

  saveTokens(accessToken: string, refreshToken?: string): void {
    safeStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) {
      safeStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  },

  clearTokens(): void {
    safeStorage.removeItem(ACCESS_TOKEN_KEY);
    safeStorage.removeItem(REFRESH_TOKEN_KEY);
  },
};
