import { prisma } from '../../config/db.js';

export interface UpdateProfileInput {
  fullName?: string;
  phone?: string;
  defaultLocation?: string;
  avatarUrl?: string;
}

export const userRepository = {
  findMeById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        roles: true,
        store: true,
      },
    });
  },

  async upsertProfileAndSyncUser(userId: string, data: UpdateProfileInput) {
    return prisma.$transaction(async (tx) => {
      const profileUpdate: Record<string, string | null> = {};
      if (data.fullName !== undefined) profileUpdate.fullName = data.fullName.trim();
      if (data.phone !== undefined) profileUpdate.phone = data.phone.trim() || null;
      if (data.defaultLocation !== undefined) {
        profileUpdate.defaultLocation = data.defaultLocation.trim() || null;
      }
      if (data.avatarUrl !== undefined) profileUpdate.avatarUrl = data.avatarUrl.trim() || null;

      const userUpdate: Record<string, string | null> = {};
      if (data.fullName !== undefined) userUpdate.name = data.fullName.trim();
      if (data.avatarUrl !== undefined) userUpdate.image = data.avatarUrl.trim() || null;

      if (Object.keys(userUpdate).length > 0) {
        await tx.user.update({
          where: { id: userId },
          data: userUpdate,
        });
      }

      return tx.profile.upsert({
        where: { userId },
        create: {
          userId,
          fullName: data.fullName?.trim() || 'Civitas UNIDA',
          phone: data.phone?.trim() || null,
          defaultLocation: data.defaultLocation?.trim() || null,
          avatarUrl: data.avatarUrl?.trim() || null,
        },
        update: profileUpdate,
      });
    });
  },
};
