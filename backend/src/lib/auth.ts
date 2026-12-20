import { APIError, betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { bearer, openAPI } from 'better-auth/plugins';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from './logger.js';

const testResetTokens = new Map<string, string>();

export function consumeTestResetToken(email: string): string | undefined {
  if (!env.IS_TEST) return undefined;
  const key = email.trim().toLowerCase();
  const token = testResetTokens.get(key);
  if (token) testResetTokens.delete(key);
  return token;
}

export async function hashPasswordArgon2id(plain: string): Promise<string> {
  return await Bun.password.hash(plain, {
    algorithm: 'argon2id',
    memoryCost: 65536,
    timeCost: 3,
  });
}

export async function verifyPasswordArgon2id(plain: string, hash: string): Promise<boolean> {
  if (!hash || !hash.startsWith('$')) {
    return false;
  }
  try {
    return await Bun.password.verify(plain, hash);
  } catch {
    return false;
  }
}

const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
if (!googleEnabled && !env.IS_TEST) {
  logger.warn('Google OAuth tidak diaktifkan (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET belum diisi).');
}

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  basePath: '/api/v1/auth',
  trustedOrigins: [...env.CORS_ORIGIN, 'souqna://'],
  database: prismaAdapter(prisma, {
    provider: 'mysql',
  }),

  advanced: {
    database: {
      generateId: () => crypto.randomUUID(),
    },
  },

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    maxPasswordLength: 128,
    requireEmailVerification: false,
    revokeSessionsOnPasswordReset: true,
    password: {
      hash: hashPasswordArgon2id,
      verify: async ({ hash, password }) => verifyPasswordArgon2id(password, hash),
    },
    sendResetPassword: async ({ user, url, token }) => {
      logger.info(`Permintaan reset kata sandi untuk ${user.email} (${url})`);
      if (env.IS_TEST) {
        testResetTokens.set(user.email.toLowerCase(), token);
      }
    },
  },

  ...(googleEnabled
    ? {
        socialProviders: {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        },
      }
    : {}),

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },

  user: {
    additionalFields: {
      isActive: {
        type: 'boolean',
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },

  rateLimit: {
    enabled: !env.IS_TEST,
    window: 60,
    max: 100,
    customRules: {
      '/request-password-reset': { window: 3600, max: 5 },
      '/sign-in/email': { window: 60, max: 20 },
    },
  },

  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await prisma.profile.upsert({
            where: { userId: user.id },
            create: {
              userId: user.id,
              fullName: user.name?.trim() || 'Civitas UNIDA',
              avatarUrl: user.image ?? null,
            },
            update: {},
          });
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const dbUser = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { isActive: true },
          });
          if (!dbUser || !dbUser.isActive) {
            throw new APIError('FORBIDDEN', {
              message: 'Akun Anda dinonaktifkan oleh Administrator kampus.',
            });
          }
        },
      },
    },
  },

  plugins: [bearer(), openAPI()],
});

export type BetterAuthSession = typeof auth.$Infer.Session;
