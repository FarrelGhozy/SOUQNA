import { PrismaClient, RoleType } from '@prisma/client';
import { env } from '../src/config/env.js';

export const ADMIN_USER_ID = 'user-admin-1';

/**
 * Menghapus seluruh data bisnis di database dalam urutan relasi yang aman.
 */
export async function clearAllTables(prisma: PrismaClient): Promise<void> {
  await prisma.adminAuditLog.deleteMany();
  await prisma.review.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.voucherRedemption.deleteMany();
  await prisma.voucher.deleteMany();
  await prisma.orderStatusHistory.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.checkout.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.store.deleteMany();
  await prisma.category.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.userRole.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.user.deleteMany();
}

/**
 * Membuat atau memperbarui akun Admin utama berdasarkan variabel ADMIN_* di backend/.env.
 * Aman dijalankan ulang kapan saja tanpa menghapus data bisnis lain di database.
 */
export async function upsertAdminFromEnv(
  prisma: PrismaClient,
  avatarUrl?: string | null
) {
  const email = env.ADMIN_EMAIL.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;
  const fullName = env.ADMIN_FULL_NAME.trim() || 'Admin Souqna';
  const phone = env.ADMIN_PHONE.trim() || null;
  const defaultLocation = env.ADMIN_LOCATION.trim() || null;

  if (!email || !email.includes('@')) {
    throw new Error(`ADMIN_EMAIL tidak valid: "${env.ADMIN_EMAIL}"`);
  }
  if (!password || password.length < 6) {
    throw new Error('ADMIN_PASSWORD minimal harus 6 karakter.');
  }

  const passwordHash = await Bun.password.hash(password, {
    algorithm: 'argon2id',
    memoryCost: 65536,
    timeCost: 3,
  });

  // Cari berdasarkan ID admin tetap terlebih dahulu, lalu fallback ke email
  const existing =
    (await prisma.user.findUnique({ where: { id: ADMIN_USER_ID }, include: { profile: true, roles: true } })) ??
    (await prisma.user.findUnique({ where: { email }, include: { profile: true, roles: true } }));

  if (existing) {
    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        email,
        passwordHash,
        isActive: true,
        emailVerified: true,
        profile: {
          upsert: {
            create: {
              fullName,
              phone,
              defaultLocation,
              avatarUrl: avatarUrl ?? null,
            },
            update: {
              fullName,
              phone,
              defaultLocation,
              ...(avatarUrl !== undefined ? { avatarUrl } : {}),
            },
          },
        },
      },
      include: { profile: true, roles: true },
    });

    const hasAdminRole = updated.roles.some((r) => r.role === RoleType.ADMIN);
    if (!hasAdminRole) {
      await prisma.userRole.create({
        data: { userId: updated.id, role: RoleType.ADMIN },
      });
    }

    // Cabut sesi refresh token lama agar kredensial baru langsung berlaku
    await prisma.refreshToken.updateMany({
      where: { userId: updated.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    console.log(`🔐 Admin diperbarui dari .env: ${email} (id: ${updated.id})`);
    return updated;
  }

  const created = await prisma.user.create({
    data: {
      id: ADMIN_USER_ID,
      email,
      passwordHash,
      isActive: true,
      emailVerified: true,
      profile: {
        create: {
          fullName,
          phone,
          defaultLocation,
          avatarUrl: avatarUrl ?? null,
        },
      },
      roles: {
        create: {
          role: RoleType.ADMIN,
        },
      },
    },
    include: { profile: true, roles: true },
  });

  console.log(`🔐 Admin dibuat dari .env: ${email} (id: ${created.id})`);
  return created;
}
