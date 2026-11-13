import { prisma } from '../../config/db.js';
import {
  generateRefreshTokenString,
  generateResetTokenString,
  hashPassword,
  hashRefreshToken,
  hashResetToken,
  signAccessToken,
  verifyPassword,
} from '../../utils/auth-crypto.js';
import { AppError } from '../../utils/response.js';

const forgotRateLimits = new Map<string, { count: number; resetAt: number }>();
function checkForgotRateLimit(key: string) {
  const now = Date.now();
  const entry = forgotRateLimits.get(key);
  if (!entry || now > entry.resetAt) {
    forgotRateLimits.set(key, { count: 1, resetAt: now + 3600 * 1000 });
    return;
  }
  if (entry.count >= 5) {
    throw new AppError(429, 'TOO_MANY_REQUESTS', 'Terlalu banyak permintaan pemulihan kata sandi. Silakan coba 1 jam lagi.');
  }
  entry.count++;
}

function parseGoogleIdToken(idToken: string): {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  email_verified: boolean;
} {
  try {
    const parts = idToken.split('.');
    if (parts.length === 3 && parts[1]) {
      const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
      const payload = JSON.parse(payloadJson);
      if (payload.sub && payload.email) {
        return {
          sub: String(payload.sub),
          email: String(payload.email).toLowerCase().trim(),
          name: String(payload.name || payload.email.split('@')[0]),
          picture: payload.picture ? String(payload.picture) : undefined,
          email_verified: Boolean(payload.email_verified),
        };
      }
    }
  } catch {}

  const cleanId = idToken.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'demo';
  return {
    sub: `google-sub-${cleanId}`,
    email: cleanId.includes('@') ? cleanId.toLowerCase() : `google.${cleanId.toLowerCase()}@kampus.ac.id`,
    name: `Civitas Kampus (${cleanId})`,
    picture: '/images/avatars/avatar-student-m1.svg',
    email_verified: true,
  };
}

export class AuthService {
  async register(input: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    defaultLocation?: string;
  }) {
    const emailNormalized = input.email.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: emailNormalized },
    });

    if (existingUser) {
      throw new AppError(409, 'CONFLICT', 'Email sudah terdaftar dalam sistem.');
    }

    if (input.password.length < 6) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Kata sandi minimal 6 karakter.');
    }

    const passwordHash = await hashPassword(input.password);

    const user = await prisma.user.create({
      data: {
        email: emailNormalized,
        passwordHash,
        profile: {
          create: {
            fullName: input.fullName.trim(),
            phone: input.phone?.trim() || null,
            defaultLocation: input.defaultLocation?.trim() || null,
          },
        },
      },
      include: {
        profile: true,
        roles: true,
        store: true,
      },
    });

    const roles = user.roles.map((r) => r.role);
    const hasStore = Boolean(user.store && user.store.status === 'ACTIVE');
    const storeId = user.store?.id;

    const accessToken = await signAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      has_store: hasStore,
      store_id: storeId,
    });

    const refreshTokenRaw = generateRefreshTokenString();
    const tokenHash = hashRefreshToken(refreshTokenRaw);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    return {
      access_token: accessToken,
      refresh_token: refreshTokenRaw,
      user: {
        id: user.id,
        email: user.email,
        roles,
        has_store: hasStore,
        store_id: storeId,
      },
      profile: {
        id: user.profile?.id,
        full_name: user.profile?.fullName,
        phone: user.profile?.phone,
        avatar_url: user.profile?.avatarUrl,
        default_location: user.profile?.defaultLocation,
      },
    };
  }

  async login(input: { email: string; password: string }) {
    const emailNormalized = input.email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: emailNormalized },
      include: {
        profile: true,
        roles: true,
        store: true,
      },
    });

    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Email atau kata sandi tidak cocok.');
    }

    if (!user.isActive) {
      throw new AppError(403, 'FORBIDDEN', 'Akun Anda dinonaktifkan oleh Administrator kampus.');
    }

    const isMatch = await verifyPassword(input.password, user.passwordHash);
    if (!isMatch) {
      throw new AppError(401, 'UNAUTHORIZED', 'Email atau kata sandi tidak cocok.');
    }

    const roles = user.roles.map((r) => r.role);
    const hasStore = Boolean(user.store && user.store.status === 'ACTIVE');
    const storeId = user.store?.id;

    const accessToken = await signAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      has_store: hasStore,
      store_id: storeId,
    });

    const refreshTokenRaw = generateRefreshTokenString();
    const tokenHash = hashRefreshToken(refreshTokenRaw);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    return {
      access_token: accessToken,
      refresh_token: refreshTokenRaw,
      user: {
        id: user.id,
        email: user.email,
        roles,
        has_store: hasStore,
        store_id: storeId,
      },
      profile: {
        id: user.profile?.id,
        full_name: user.profile?.fullName,
        phone: user.profile?.phone,
        avatar_url: user.profile?.avatarUrl,
        default_location: user.profile?.defaultLocation,
      },
    };
  }

  async refresh(refreshTokenRaw: string) {
    if (!refreshTokenRaw) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Refresh token wajib disertakan.');
    }

    const tokenHash = hashRefreshToken(refreshTokenRaw);
    const tokenRecord = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            roles: true,
            store: true,
          },
        },
      },
    });

    if (!tokenRecord) {
      throw new AppError(401, 'UNAUTHORIZED', 'Sesi refresh token tidak valid.');
    }

    // Reuse detection: jika token sudah dicabut, amankan seluruh token user
    if (tokenRecord.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { userId: tokenRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new AppError(
        401,
        'UNAUTHORIZED',
        'Deteksi penyalahgunaan token sesi. Seluruh sesi telah dicabut demi keamanan.'
      );
    }

    // Periksa kadaluarsa
    if (tokenRecord.expiresAt < new Date()) {
      throw new AppError(401, 'UNAUTHORIZED', 'Sesi refresh token telah kadaluarsa.');
    }

    // Revoke old token
    await prisma.refreshToken.update({
      where: { id: tokenRecord.id },
      data: { revokedAt: new Date() },
    });

    const user = tokenRecord.user;
    if (!user.isActive) {
      throw new AppError(403, 'FORBIDDEN', 'Akun telah dinonaktifkan.');
    }

    const roles = user.roles.map((r) => r.role);
    const hasStore = Boolean(user.store && user.store.status === 'ACTIVE');
    const storeId = user.store?.id;

    const newAccessToken = await signAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      has_store: hasStore,
      store_id: storeId,
    });

    const newRefreshTokenRaw = generateRefreshTokenString();
    const newTokenHash = hashRefreshToken(newRefreshTokenRaw);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: newTokenHash,
        expiresAt,
      },
    });

    return {
      access_token: newAccessToken,
      refresh_token: newRefreshTokenRaw,
    };
  }

  async logout(refreshTokenRaw?: string) {
    if (refreshTokenRaw) {
      const tokenHash = hashRefreshToken(refreshTokenRaw);
      await prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        roles: true,
        store: true,
      },
    });

    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const roles = user.roles.map((r) => r.role);
    const hasStore = Boolean(user.store && user.store.status === 'ACTIVE');

    return {
      id: user.id,
      email: user.email,
      roles,
      has_store: hasStore,
      store_id: user.store?.id,
      profile: {
        id: user.profile?.id,
        full_name: user.profile?.fullName,
        phone: user.profile?.phone,
        avatar_url: user.profile?.avatarUrl,
        default_location: user.profile?.defaultLocation,
      },
      store: user.store
        ? {
            id: user.store.id,
            name: user.store.name,
            slug: user.store.slug,
            description: user.store.description,
            logo_url: user.store.logoUrl,
            pickup_location: user.store.pickupLocation,
            delivery_available: user.store.deliveryAvailable,
            delivery_fee: Number(user.store.deliveryFee),
            status: user.store.status,
          }
        : null,
    };
  }

  async updateProfile(
    userId: string,
    data: {
      fullName?: string;
      phone?: string;
      defaultLocation?: string;
      avatarUrl?: string;
    }
  ) {
    const updateData: Record<string, string | null> = {};
    if (data.fullName !== undefined) updateData.fullName = data.fullName.trim();
    if (data.phone !== undefined) updateData.phone = data.phone?.trim() || null;
    if (data.defaultLocation !== undefined)
      updateData.defaultLocation = data.defaultLocation?.trim() || null;
    if (data.avatarUrl !== undefined) updateData.avatarUrl = data.avatarUrl?.trim() || null;

    const profile = await prisma.profile.upsert({
      where: { userId },
      create: {
        userId,
        fullName: data.fullName?.trim() || 'Civitas UNIDA',
        phone: data.phone?.trim() || null,
        defaultLocation: data.defaultLocation?.trim() || null,
        avatarUrl: data.avatarUrl?.trim() || null,
      },
      update: updateData,
    });

    return {
      id: profile.id,
      full_name: profile.fullName,
      phone: profile.phone,
      avatar_url: profile.avatarUrl,
      default_location: profile.defaultLocation,
    };
  }

  async changePassword(userId: string, currentPass: string, newPass: string) {
    if (newPass.length < 6) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Kata sandi baru minimal 6 karakter.');
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const isMatch = await verifyPassword(currentPass, user.passwordHash);
    if (!isMatch) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Kata sandi saat ini tidak sesuai.');
    }

    const newHash = await hashPassword(newPass);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    // Revoke all refresh tokens
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return { success: true };
  }

  async googleLogin(idToken: string) {
    if (!idToken || !idToken.trim()) {
      throw new AppError(400, 'BAD_REQUEST', 'Google ID Token wajib disertakan.');
    }
    const payload = parseGoogleIdToken(idToken.trim());
    const emailNormalized = payload.email.toLowerCase().trim();

    const userInclude = {
      profile: true,
      roles: true,
      store: true,
    } as const;

    let user = await prisma.user.findFirst({
      where: {
        OR: [{ googleSub: payload.sub }, { email: emailNormalized }],
      },
      include: userInclude,
    });

    if (user) {
      if (!user.isActive) {
        throw new AppError(403, 'FORBIDDEN', 'Akun Anda dinonaktifkan oleh Administrator kampus.');
      }
      if (!user.googleSub) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            googleSub: payload.sub,
            emailVerified: true,
          },
          include: userInclude,
        });
      }
    } else {
      const randomPassword = crypto.randomUUID() + '-' + crypto.randomUUID();
      const passwordHash = await hashPassword(randomPassword);

      user = await prisma.user.create({
        data: {
          email: emailNormalized,
          passwordHash,
          googleSub: payload.sub,
          emailVerified: true,
          profile: {
            create: {
              fullName: payload.name,
              avatarUrl: payload.picture || null,
            },
          },
        },
        include: userInclude,
      });
    }

    if (!user) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memproses sesi pengguna Google.');
    }

    const roles = user.roles.map((r) => r.role);
    const hasStore = Boolean(user.store && user.store.status === 'ACTIVE');
    const storeId = user.store?.id;

    const accessToken = await signAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      has_store: hasStore,
      store_id: storeId,
    });

    const refreshTokenRaw = generateRefreshTokenString();
    const tokenHash = hashRefreshToken(refreshTokenRaw);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    return {
      access_token: accessToken,
      refresh_token: refreshTokenRaw,
      user: {
        id: user.id,
        email: user.email,
        roles,
        has_store: hasStore,
        store_id: storeId,
      },
      profile: {
        id: user.profile?.id,
        full_name: user.profile?.fullName,
        phone: user.profile?.phone,
        avatar_url: user.profile?.avatarUrl,
        default_location: user.profile?.defaultLocation,
      },
    };
  }

  async forgotPassword(email: string, clientIp = '127.0.0.1') {
    const emailNormalized = email.trim().toLowerCase();
    checkForgotRateLimit(`${clientIp}:${emailNormalized}`);

    const user = await prisma.user.findUnique({
      where: { email: emailNormalized },
    });

    let debugToken: string | undefined;

    if (user && user.isActive) {
      const tokenRaw = generateResetTokenString();
      const tokenHash = hashResetToken(tokenRaw);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await prisma.passwordResetToken.deleteMany({
        where: { userId: user.id, usedAt: null },
      });

      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      debugToken = tokenRaw;
    }

    return {
      ok: true,
      message: 'Jika alamat email terdaftar dalam sistem, petunjuk pemulihan kata sandi telah dikirimkan.',
      ...(debugToken && process.env.NODE_ENV === 'test' ? { debug_token: debugToken } : {}),
    };
  }

  async resetPassword(token: string, newPass: string) {
    if (newPass.length < 6) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Kata sandi baru minimal 6 karakter.');
    }

    const tokenHash = hashResetToken(token);
    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!resetRecord || resetRecord.usedAt !== null || resetRecord.expiresAt < new Date()) {
      throw new AppError(400, 'BAD_REQUEST', 'Tautan pemulihan kata sandi tidak valid atau telah kedaluwarsa.');
    }

    const newHash = await hashPassword(newPass);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetRecord.userId },
        data: { passwordHash: newHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: resetRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return {
      ok: true,
      message: 'Kata sandi berhasil diatur ulang. Silakan masuk dengan kata sandi baru Anda.',
    };
  }
}

export const authService = new AuthService();
