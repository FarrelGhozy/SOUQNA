import { Prisma } from '@prisma/client';
import { Errors } from '../../lib/errors.js';
import { slugify } from '../../utils/slug.js';
import { merchantRepository } from './merchant.repository.js';

export interface CreateStoreInput {
  name: string;
  description: string;
  pickupLocation: string;
  deliveryAvailable?: boolean;
  deliveryFee?: number;
  logoUrl?: string;
}

export interface UpdateStoreInput {
  name?: string;
  description?: string;
  pickupLocation?: string;
  deliveryAvailable?: boolean;
  deliveryFee?: number;
  logoUrl?: string;
}

export class MerchantStoreService {
  async requireOwnedStore(userId: string) {
    const store = await merchantRepository.findStoreByOwnerId(userId);
    if (!store) {
      throw Errors.notFound('Gerai toko tidak ditemukan.');
    }
    return store;
  }

  async getStore(userId: string) {
    const store = await merchantRepository.findStoreOverviewByOwnerId(userId);
    if (!store) {
      throw Errors.notFound('Gerai toko belum didaftarkan.');
    }

    return {
      id: store.id,
      name: store.name,
      slug: store.slug,
      description: store.description,
      logo_url: store.logoUrl,
      pickup_location: store.pickupLocation,
      delivery_available: store.deliveryAvailable,
      delivery_fee: Number(store.deliveryFee),
      status: store.status,
      total_products: store._count.products,
      total_orders: store._count.orders,
    };
  }

  async createStore(userId: string, input: CreateStoreInput) {
    const existing = await merchantRepository.findStoreByOwnerId(userId);
    if (existing) {
      throw Errors.badRequest('Satu akun pengguna hanya dapat memiliki 1 gerai toko.');
    }

    let baseSlug = slugify(input.name);
    if (!baseSlug) {
      baseSlug = 'toko-' + Math.random().toString(36).substring(2, 6);
    }

    let slug = baseSlug;
    let counter = 1;
    while (await merchantRepository.findStoreBySlug(slug)) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    const store = await merchantRepository.createStore({
      ownerId: userId,
      name: input.name.trim(),
      slug,
      description: input.description.trim(),
      pickupLocation: input.pickupLocation.trim(),
      deliveryAvailable: input.deliveryAvailable ?? true,
      deliveryFee: new Prisma.Decimal(
        (input.deliveryAvailable ?? true) ? input.deliveryFee || 0 : 0
      ),
      logoUrl: input.logoUrl?.trim() || null,
    });

    return {
      id: store.id,
      name: store.name,
      slug: store.slug,
      description: store.description,
      logo_url: store.logoUrl,
      pickup_location: store.pickupLocation,
      delivery_available: store.deliveryAvailable,
      delivery_fee: Number(store.deliveryFee),
      status: store.status,
    };
  }

  async updateStore(userId: string, input: UpdateStoreInput) {
    const store = await this.requireOwnedStore(userId);

    const updateData: Prisma.StoreUpdateInput = {};
    if (input.name !== undefined) updateData.name = input.name.trim();
    if (input.description !== undefined) updateData.description = input.description.trim();
    if (input.pickupLocation !== undefined) {
      updateData.pickupLocation = input.pickupLocation.trim();
    }
    if (input.deliveryAvailable !== undefined) {
      updateData.deliveryAvailable = input.deliveryAvailable;
      if (!input.deliveryAvailable) {
        updateData.deliveryFee = new Prisma.Decimal(0);
      }
    }
    if (input.deliveryFee !== undefined) {
      const isDeliveryActive =
        input.deliveryAvailable !== undefined ? input.deliveryAvailable : store.deliveryAvailable;
      updateData.deliveryFee = new Prisma.Decimal(isDeliveryActive ? input.deliveryFee : 0);
    }
    if (input.logoUrl !== undefined) updateData.logoUrl = input.logoUrl?.trim() || null;

    const updated = await merchantRepository.updateStoreById(store.id, updateData);

    return {
      id: updated.id,
      name: updated.name,
      slug: updated.slug,
      description: updated.description,
      logo_url: updated.logoUrl,
      pickup_location: updated.pickupLocation,
      delivery_available: updated.deliveryAvailable,
      delivery_fee: Number(updated.deliveryFee),
      status: updated.status,
    };
  }
}

export const merchantStoreService = new MerchantStoreService();
