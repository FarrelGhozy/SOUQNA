import axios, { create, isAxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL } from './env.js';
import { tokenStorage } from './token-storage.js';
import { normalizeApiError } from './api-error.js';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  hasRetried?: boolean;
}

type QueueItem = {
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
  config: RetryableRequestConfig;
};

let onAuthExpiredHandler: (() => void) | null = null;

export function registerAuthExpiredHandler(handler: (() => void) | null): void {
  onAuthExpiredHandler = handler;
}

export const http: AxiosInstance = create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

http.interceptors.request.use(
  (config) => {
    const token = tokenStorage.getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(normalizeApiError(error))
);

let isRefreshing = false;
let failedQueue: QueueItem[] = [];

function processQueue(error: unknown, token: string | null = null): void {
  for (const item of failedQueue) {
    if (error) {
      item.reject(error);
    } else {
      if (token && item.config.headers) {
        item.config.headers.Authorization = `Bearer ${token}`;
      }
      item.resolve(http(item.config));
    }
  }
  failedQueue = [];
}

function shouldSkipRefresh(url?: string): boolean {
  if (!url) return false;
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/register') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/google')
  );
}

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config as RetryableRequestConfig | undefined;

    if (
      isAxiosError(error) &&
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest.hasRetried &&
      !shouldSkipRefresh(originalRequest.url)
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject, config: originalRequest });
        });
      }

      originalRequest.hasRetried = true;
      isRefreshing = true;

      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) {
        isRefreshing = false;
        tokenStorage.clearTokens();
        return Promise.reject(normalizeApiError(error));
      }

      try {
        const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refresh_token: refreshToken,
        });
        const newAccess = String(data?.data?.access_token ?? '');
        const newRefresh = data?.data?.refresh_token ? String(data.data.refresh_token) : undefined;
        tokenStorage.saveTokens(newAccess, newRefresh);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        }
        processQueue(null, newAccess);
        return http(originalRequest);
      } catch (refreshErr) {
        const normalized = normalizeApiError(refreshErr);
        processQueue(normalized, null);
        tokenStorage.clearTokens();
        if (onAuthExpiredHandler) {
          onAuthExpiredHandler();
        } else if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('souqna:auth-changed'));
        }
        return Promise.reject(normalized);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(normalizeApiError(error));
  }
);
