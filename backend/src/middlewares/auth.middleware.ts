import { Elysia } from 'elysia';
import { prisma } from '../config/db.js';
import { auth } from '../lib/auth.js';
import { Errors } from '../lib/errors.js';

export interface AuthContextUser {
  id: string;
  email: string;
  roles: string[];
  hasStore: boolean;
  storeId?: string;
}

export const authContext = new Elysia({ name: 'auth-context' })
  .derive({ as: 'scoped' }, async ({ request }) => {
    const session = await auth.api
      .getSession({
        headers: request.headers,
        query: { disableCookieCache: true },
      })
      .catch(() => null);

    if (!session?.user?.id) {
      return { user: null as AuthContextUser | null };
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        isActive: true,
        roles: { select: { role: true } },
        store: { select: { id: true, status: true } },
      },
    });

    if (!dbUser || !dbUser.isActive) {
      return { user: null as AuthContextUser | null };
    }

    const user: AuthContextUser = {
      id: dbUser.id,
      email: dbUser.email,
      // Selalu gunakan role langsung dari DB (menutup celah token claim basi)
      roles: dbUser.roles.map((r) => r.role),
      hasStore: Boolean(dbUser.store && dbUser.store.status === 'ACTIVE'),
      storeId: dbUser.store?.id,
    };

    return { user };
  });

export function requireAuth(user: AuthContextUser | null): AuthContextUser {
  if (!user) {
    throw Errors.unauthorized();
  }
  return user;
}

export function requireAdmin(user: AuthContextUser | null): AuthContextUser {
  const authed = requireAuth(user);
  if (!authed.roles.includes('ADMIN')) {
    throw Errors.forbidden('Akses ditolak: Operasi ini hanya dapat diakses oleh Administrator.');
  }
  return authed;
}

export async function requireMerchant(user: AuthContextUser | null) {
  const authed = requireAuth(user);
  const store = await prisma.store.findUnique({
    where: { ownerId: authed.id },
  });

  if (!store || store.status !== 'ACTIVE') {
    throw Errors.forbidden('Akses ditolak: Pengguna tidak memiliki gerai toko aktif di SOUQNA.');
  }

  return { user: authed, store };
}
