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
  await prisma.verification.deleteMany();
  await prisma.account.deleteMany();
  await prisma.session.deleteMany();
  await prisma.userRole.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.user.deleteMany();
}

/**
 * Membuat atau memperbarui akun Admin utama + Better Auth credential account dari backend/.env.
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

  const existing =
    (await prisma.user.findUnique({ where: { id: ADMIN_USER_ID }, include: { profile: true, roles: true } })) ??
    (await prisma.user.findUnique({ where: { email }, include: { profile: true, roles: true } }));

  if (existing) {
    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        name: fullName,
        email,
        ...(avatarUrl !== undefined ? { image: avatarUrl } : {}),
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

    const credentialAccount = await prisma.account.findFirst({
      where: { userId: updated.id, providerId: 'credential' },
    });
    if (credentialAccount) {
      await prisma.account.update({
        where: { id: credentialAccount.id },
        data: { accountId: updated.id, password: passwordHash },
      });
    } else {
      await prisma.account.create({
        data: {
          userId: updated.id,
          accountId: updated.id,
          providerId: 'credential',
          password: passwordHash,
        },
      });
    }

    const hasAdminRole = updated.roles.some((r) => r.role === RoleType.ADMIN);
    if (!hasAdminRole) {
      await prisma.userRole.create({
        data: { userId: updated.id, role: RoleType.ADMIN },
      });
    }

    // Cabut seluruh sesi aktif admin saat kredensial diperbarui
    await prisma.session.deleteMany({
      where: { userId: updated.id },
    });

    console.log(`🔐 Admin diperbarui dari .env: ${email} (id: ${updated.id})`);
    return updated;
  }

  const created = await prisma.user.create({
    data: {
      id: ADMIN_USER_ID,
      name: fullName,
      email,
      image: avatarUrl ?? null,
      isActive: true,
      emailVerified: true,
      accounts: {
        create: {
          accountId: ADMIN_USER_ID,
          providerId: 'credential',
          password: passwordHash,
        },
      },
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
