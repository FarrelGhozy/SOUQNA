import { Elysia } from 'elysia';
import { prisma } from '../config/db.js';
import { verifyAccessToken, type JwtUserPayload } from '../utils/auth-crypto.js';
import { AppError } from '../utils/response.js';

export interface AuthContextUser {
  id: string;
  email: string;
  roles: string[];
  hasStore: boolean;
  storeId?: string;
}

export const authContext = new Elysia({ name: 'auth-context' })
  .derive({ as: 'scoped' }, async ({ headers }) => {
    const authHeader = headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { user: null as AuthContextUser | null };
    }

    const token = authHeader.substring(7).trim();
    if (!token) {
      return { user: null as AuthContextUser | null };
    }

    const payload = await verifyAccessToken(token);
    if (!payload || !payload.sub) {
      return { user: null as AuthContextUser | null };
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: payload.sub },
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

    const liveRoles = dbUser.roles.map((r) => r.role);
    const roles = liveRoles.length > 0 ? liveRoles : (payload.roles || []);

    const user: AuthContextUser = {
      id: dbUser.id,
      email: dbUser.email,
      roles,
      hasStore: Boolean(dbUser.store && dbUser.store.status === 'ACTIVE'),
      storeId: dbUser.store?.id,
    };

    return { user };
  });

export function requireAuth(user: AuthContextUser | null): AuthContextUser {
  if (!user) {
    throw new AppError(
      401,
      'UNAUTHORIZED',
      'Sesi tidak ditemukan atau telah berakhir. Silakan masuk kembali.'
    );
  }
  return user;
}

export function requireAdmin(user: AuthContextUser | null): AuthContextUser {
  const authed = requireAuth(user);
  if (!authed.roles.includes('ADMIN')) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Akses ditolak: Operasi ini hanya dapat diakses oleh Administrator.'
    );
  }
  return authed;
}

export async function requireMerchant(user: AuthContextUser | null) {
  const authed = requireAuth(user);
  const store = await prisma.store.findUnique({
    where: { ownerId: authed.id },
  });

  if (!store || store.status !== 'ACTIVE') {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Akses ditolak: Pengguna tidak memiliki gerai toko aktif di SOUQNA.'
    );
  }

  return { user: authed, store };
}
