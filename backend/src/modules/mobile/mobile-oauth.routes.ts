import { Elysia } from 'elysia';
import { auth } from '../../lib/auth.js';

const DEFAULT_MOBILE_CALLBACK = 'souqna://auth/callback';

export function resolveSafeMobileCallback(raw?: string): string {
  if (!raw) return DEFAULT_MOBILE_CALLBACK;
  const trimmed = raw.trim();
  if (trimmed === DEFAULT_MOBILE_CALLBACK || trimmed.startsWith(`${DEFAULT_MOBILE_CALLBACK}?`)) {
    return trimmed;
  }
  return DEFAULT_MOBILE_CALLBACK;
}

export function buildMobileRedirectUrl(baseCallback: string, params: Record<string, string>): string {
  const url = new URL(baseCallback);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

export const mobileOauthRoutes = new Elysia({ prefix: '/mobile' }).get(
  '/oauth-callback',
  async ({ request, query, redirect }) => {
    const safeCallback = resolveSafeMobileCallback(
      typeof query.redirect_uri === 'string' ? query.redirect_uri : undefined
    );

    try {
      const sessionData = await auth.api.getSession({
        headers: request.headers,
      });
      const token = sessionData?.session?.token;
      if (!token) {
        return redirect(buildMobileRedirectUrl(safeCallback, { error: 'oauth' }), 302);
      }
      return redirect(buildMobileRedirectUrl(safeCallback, { token }), 302);
    } catch {
      return redirect(buildMobileRedirectUrl(safeCallback, { error: 'oauth' }), 302);
    }
  },
  {
    detail: {
      tags: ['Authentication'],
      summary: 'Bridge callback OAuth Better Auth ke deep link mobile souqna://auth/callback',
    },
  }
);
