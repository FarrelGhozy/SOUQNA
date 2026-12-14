import { create, isAxiosError, type AxiosInstance, type AxiosResponse } from 'axios';
import { API_BASE_URL } from './env.js';
import { tokenStorage } from './token-storage.js';
import { normalizeApiError } from './api-error.js';

let onAuthExpiredHandler: (() => void) | null = null;

export function registerAuthExpiredHandler(handler: (() => void) | null): void {
  onAuthExpiredHandler = handler;
}

export const http: AxiosInstance = create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

function readAuthTokenHeader(headers: unknown): string | undefined {
  if (!headers || typeof headers !== 'object') return undefined;
  const rec = headers as Record<string, unknown>;
  const raw =
    typeof (rec as { get?: (name: string) => unknown }).get === 'function'
      ? (rec as { get: (name: string) => unknown }).get('set-auth-token')
      : (rec['set-auth-token'] ?? rec['Set-Auth-Token']);
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : undefined;
}

function isAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return url.includes('/auth/');
}

http.interceptors.request.use(
  (config) => {
    const token = tokenStorage.getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (typeof FormData !== 'undefined' && config.data instanceof FormData && config.headers) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(normalizeApiError(error))
);

http.interceptors.response.use(
  (response: AxiosResponse) => {
    const rotatedToken = readAuthTokenHeader(response.headers);
    if (rotatedToken) {
      tokenStorage.saveTokens(rotatedToken);
    }
    return response;
  },
  (error) => {
    if (isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url;
      const hadBearerToken = Boolean(tokenStorage.getAccessToken());

      if (!isAuthEndpoint(url)) {
        tokenStorage.clearTokens();

        // Saat memeriksa /me (mis. saat refresh halaman), bersihkan sesi secara senyap tanpa toast paksa
        const isSilentMeCheck = url === '/me' || url === '/auth/get-session';
        if (hadBearerToken && !isSilentMeCheck) {
          if (onAuthExpiredHandler) {
            onAuthExpiredHandler();
          } else if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('souqna:auth-changed'));
          }
        }
      }
    }

    return Promise.reject(normalizeApiError(error));
  }
);
