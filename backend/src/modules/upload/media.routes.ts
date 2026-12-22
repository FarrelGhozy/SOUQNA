import { Elysia } from 'elysia';
import { Errors } from '../../lib/errors.js';
import { storageService } from '../../services/storage/index.js';

const ALLOWED_MEDIA_KEY_REGEX = /^(avatars|stores|products)\/[a-zA-Z0-9._/-]+$/;

export function normalizeMediaKey(raw: string): string | null {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }

  if (
    !decoded ||
    decoded.startsWith('/') ||
    decoded.includes('\\') ||
    decoded.includes('\0') ||
    decoded.includes('..') ||
    decoded.includes('//')
  ) {
    return null;
  }

  return ALLOWED_MEDIA_KEY_REGEX.test(decoded) ? decoded : null;
}

export const mediaRoutes = new Elysia({ prefix: '/media' }).get(
  '/*',
  async ({ params, request }) => {
    const rawKey = params['*'] || '';
    const key = normalizeMediaKey(rawKey);
    if (!key) {
      throw Errors.validation('Kunci berkas media tidak valid.');
    }

    const obj = await storageService.getObject(key);
    if (!obj) {
      throw Errors.notFound('Berkas media tidak ditemukan.');
    }

    const headers: Record<string, string> = {
      'Content-Type': obj.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    };

    if (obj.contentType.toLowerCase().includes('svg')) {
      headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";
    }

    if (obj.etag) {
      headers['ETag'] = obj.etag;
      const ifNoneMatch = request.headers.get('if-none-match');
      if (ifNoneMatch && ifNoneMatch.split(',').some((t) => t.trim() === obj.etag)) {
        return new Response(null, { status: 304, headers });
      }
    }

    if (typeof obj.contentLength === 'number') {
      headers['Content-Length'] = String(obj.contentLength);
    }

    return new Response(obj.body, {
      status: 200,
      headers,
    });
  },
  {
    detail: {
      tags: ['Uploads & Media'],
      summary: 'Mengambil berkas media privat dari S3 melalui proxy backend',
    },
  }
);
