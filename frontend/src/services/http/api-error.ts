import { isAxiosError } from 'axios';
import type { ApiValidationErrorItem } from '../../types/index.js';

export class AppApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly errors?: ApiValidationErrorItem[];

  constructor(
    message: string,
    status = 500,
    code = 'INTERNAL_ERROR',
    errors?: ApiValidationErrorItem[]
  ) {
    super(message);
    this.name = 'AppApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export function normalizeApiError(error: unknown): AppApiError {
  if (error instanceof AppApiError) return error;

  if (isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const payload = error.response?.data as
      | { message?: string; code?: string; errors?: ApiValidationErrorItem[] }
      | undefined;

    if (payload?.message) {
      return new AppApiError(
        payload.message,
        status,
        payload.code || 'API_ERROR',
        payload.errors
      );
    }

    if (error.code === 'ECONNABORTED') {
      return new AppApiError('Permintaan melebihi batas waktu. Coba lagi.', 408, 'TIMEOUT');
    }

    if (status === 0) {
      return new AppApiError(
        'Tidak dapat terhubung ke server SOUQNA. Periksa koneksi Anda.',
        0,
        'NETWORK_ERROR'
      );
    }

    return new AppApiError(error.message || 'Terjadi kesalahan pada server.', status, 'HTTP_ERROR');
  }

  if (error instanceof Error) {
    return new AppApiError(error.message, 400, 'CLIENT_ERROR');
  }

  return new AppApiError('Terjadi kesalahan tak terduga.', 500, 'UNKNOWN_ERROR');
}
