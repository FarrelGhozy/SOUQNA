import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'bun:test';
import { AppApiError, normalizeApiError } from '../services/http/api-error.js';

describe('HTTP Error Normalization (AppApiError)', () => {
  it('returns existing AppApiError instance untouched', () => {
    const original = new AppApiError('Stok tidak cukup', 409, 'OUT_OF_STOCK');
    const normalized = normalizeApiError(original);
    expect(normalized).toBe(original);
    expect(normalized.status).toBe(409);
    expect(normalized.code).toBe('OUT_OF_STOCK');
  });

  it('extracts backend message, code, and validation errors from AxiosError', () => {
    const err = new AxiosError(
      'Request failed',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          message: 'Data masukan tidak valid.',
          code: 'VALIDATION_ERROR',
          errors: [{ field: 'email', message: 'Format email salah' }],
        },
      }
    );

    const normalized = normalizeApiError(err);
    expect(normalized.status).toBe(422);
    expect(normalized.code).toBe('VALIDATION_ERROR');
    expect(normalized.message).toBe('Data masukan tidak valid.');
    expect(normalized.errors).toEqual([{ field: 'email', message: 'Format email salah' }]);
  });

  it('normalizes Axios timeout errors into 408 TIMEOUT', () => {
    const err = new AxiosError('timeout of 10000ms exceeded', 'ECONNABORTED');
    const normalized = normalizeApiError(err);
    expect(normalized.status).toBe(408);
    expect(normalized.code).toBe('TIMEOUT');
  });

  it('normalizes network failures without response into NETWORK_ERROR', () => {
    const err = new AxiosError('Network Error', 'ERR_NETWORK');
    const normalized = normalizeApiError(err);
    expect(normalized.status).toBe(0);
    expect(normalized.code).toBe('NETWORK_ERROR');
  });

  it('normalizes generic JS Error and unknown thrown values', () => {
    const fromError = normalizeApiError(new Error('Kesalahan lokal'));
    expect(fromError.status).toBe(400);
    expect(fromError.code).toBe('CLIENT_ERROR');
    expect(fromError.message).toBe('Kesalahan lokal');

    const fromUnknown = normalizeApiError('unexpected string');
    expect(fromUnknown.status).toBe(500);
    expect(fromUnknown.code).toBe('UNKNOWN_ERROR');
  });

  it('localizes native Better Auth error codes into friendly Indonesian messages', () => {
    const err = new AxiosError(
      'Request failed',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          code: 'INVALID_EMAIL_OR_PASSWORD',
          message: 'Invalid email or password',
        },
      }
    );

    const normalized = normalizeApiError(err);
    expect(normalized.status).toBe(401);
    expect(normalized.code).toBe('INVALID_EMAIL_OR_PASSWORD');
    expect(normalized.message).toBe('Email atau kata sandi tidak cocok.');
  });
});
