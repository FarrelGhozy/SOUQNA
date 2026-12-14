import { Errors } from '../../lib/errors.js';
import { userRepository, type UpdateProfileInput } from './user.repository.js';

export const meService = {
  async getMe(userId: string) {
    const user = await userRepository.findMeById(userId);
    if (!user) {
      throw Errors.notFound('Pengguna tidak ditemukan.');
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
        full_name: user.profile?.fullName ?? user.name,
        phone: user.profile?.phone ?? null,
        avatar_url: user.profile?.avatarUrl ?? user.image ?? null,
        default_location: user.profile?.defaultLocation ?? null,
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
  },

  async updateProfile(userId: string, data: UpdateProfileInput) {
    const profile = await userRepository.upsertProfileAndSyncUser(userId, data);

    return {
      id: profile.id,
      full_name: profile.fullName,
      phone: profile.phone,
      avatar_url: profile.avatarUrl,
      default_location: profile.defaultLocation,
    };
  },
};
