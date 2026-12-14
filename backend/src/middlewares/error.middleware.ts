import { Elysia } from 'elysia';
import { AppError, mapPrismaError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import type { ApiErrorResponse } from '../utils/response.js';

interface ValidationIssue {
  path?: string;
  message?: string;
}

export const errorMiddleware = new Elysia({ name: 'global-error-handler' })
  .onError({ as: 'global' }, ({ code, error, request, set }): ApiErrorResponse => {
    const url = new URL(request.url);
    const routeLabel = `${request.method} ${url.pathname}${url.search}`;

    if (error instanceof AppError) {
      set.status = error.statusCode;
      logger.warn(`${routeLabel} ${error.statusCode} ${error.code}: ${error.message}`);
      return {
        success: false,
        message: error.message,
        code: error.code,
        errors: error.errors,
      };
    }

    const prismaMapped = mapPrismaError(error);
    if (prismaMapped) {
      set.status = prismaMapped.statusCode;
      logger.warn(`${routeLabel} ${prismaMapped.statusCode} ${prismaMapped.code}: ${prismaMapped.message}`);
      return {
        success: false,
        message: prismaMapped.message,
        code: prismaMapped.code,
      };
    }

    if (code === 'VALIDATION') {
      set.status = 400;
      const errObj = error as { all?: ValidationIssue[] };
      const fields = errObj.all?.map((e) => ({
        field: String(e.path || ''),
        message: e.message || 'Nilai tidak valid',
      }));
      const summary =
        fields?.map((f) => `${f.field || 'body'}: ${f.message}`).join('; ') || 'Validasi gagal';
      logger.warn(`${routeLabel} 400 VALIDATION_ERROR: ${summary}`);
      return {
        success: false,
        message: 'Validasi data masukan tidak sesuai spesifikasi.',
        code: 'VALIDATION_ERROR',
        errors: fields,
      };
    }

    if (code === 'NOT_FOUND') {
      set.status = 404;
      logger.warn(`${routeLabel} 404 NOT_FOUND: Rute endpoint tidak ditemukan.`);
      return {
        success: false,
        message: 'Rute endpoint tidak ditemukan.',
        code: 'NOT_FOUND',
      };
    }

    logger.error(`${routeLabel} 500 INTERNAL_ERROR:`, error);
    set.status = 500;
    return {
      success: false,
      message: 'Terjadi kesalahan internal pada server.',
      code: 'INTERNAL_ERROR',
    };
  });
