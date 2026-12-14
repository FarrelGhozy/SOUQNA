import { isAxiosError } from 'axios';
import type { ApiValidationErrorItem } from '../../types/index.js';

const BETTER_AUTH_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Email atau kata sandi tidak cocok.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Email ini sudah terdaftar. Silakan masuk.',
  USER_ALREADY_EXISTS: 'Email ini sudah terdaftar. Silakan masuk.',
  PASSWORD_TOO_SHORT: 'Kata sandi terlalu pendek (minimal 6 karakter).',
  PASSWORD_TOO_LONG: 'Kata sandi terlalu panjang.',
  INVALID_EMAIL: 'Format alamat email tidak valid.',
  INVALID_TOKEN: 'Token pemulihan tidak valid atau telah kedaluwarsa.',
  TOKEN_EXPIRED: 'Token pemulihan telah kedaluwarsa. Silakan minta ulang.',
  INVALID_PASSWORD: 'Kata sandi saat ini tidak sesuai.',
  PROVIDER_NOT_FOUND: 'Login Google OAuth belum diaktifkan di server.',
  TOO_MANY_REQUESTS: 'Terlalu banyak percobaan. Silakan tunggu beberapa saat lagi.',
  UNAUTHORIZED: 'Sesi Anda tidak valid atau telah berakhir.',
};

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

    if (payload?.message || payload?.code) {
      const code = payload.code || 'API_ERROR';
      const localized = BETTER_AUTH_MESSAGES[code] || payload.message || 'Terjadi kesalahan pada server.';
      return new AppApiError(localized, status, code, payload.errors);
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
