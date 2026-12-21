import type { Order, Product, ProductVariant, Store } from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import {
  mapProductFromBackend,
  mapStoreFromBackend,
  mapVariantFromBackend,
} from './mappers/catalog.mapper.js';
import { mapOrderFromBackend } from './mappers/order.mapper.js';
import { merchantMock } from '../mocks/adapter/merchant.adapter.js';
import { authService } from './auth.service.js';

export const merchantService = {
  async getMyStore(): Promise<Store | null> {
    if (isMockActive()) return merchantMock.getMyStore();
    try {
      const { data } = await http.get('/merchant/store');
      return data.data ? mapStoreFromBackend(data.data) : null;
    } catch {
      return null;
    }
  },

  async createMyStore(input: {
    name: string;
    description?: string;
    logo_url?: string;
    pickup_location: string;
    delivery_available: boolean;
    delivery_fee: number;
  }): Promise<Store> {
    if (isMockActive()) return merchantMock.createMyStore(input);
    const { data } = await http.post('/merchant/store', {
      name: input.name,
      description: input.description || 'Toko merchant SOUQNA.',
      pickup_location: input.pickup_location,
      delivery_available: input.delivery_available,
      delivery_fee: input.delivery_fee,
      logo_url: input.logo_url || undefined,
    });
    const s = mapStoreFromBackend(data.data);
    await authService.getMe().catch(() => null);
    return s;
  },

  async updateMyStore(patch: {
    name?: string;
    description?: string;
    logo_url?: string;
    pickup_location?: string;
    delivery_available?: boolean;
    delivery_fee?: number;
  }): Promise<Store> {
    if (isMockActive()) return merchantMock.updateMyStore(patch);
    const { data } = await http.patch('/merchant/store', {
      name: patch.name,
      description: patch.description,
      pickup_location: patch.pickup_location,
      delivery_available: patch.delivery_available,
      delivery_fee: patch.delivery_fee,
      logo_url: patch.logo_url,
    });
    return mapStoreFromBackend(data.data);
  },

  async getMyProducts(): Promise<Product[]> {
    if (isMockActive()) return merchantMock.getMyProducts();
    const { data } = await http.get('/merchant/products');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapProductFromBackend);
  },

  async createMyProduct(input: {
    name: string;
    category_id: string;
    description?: string;
    status?: Product['status'];
    image_url?: string;
    variants: { label: string; price: number; stock_quantity: number }[];
  }): Promise<Product> {
    if (isMockActive()) return merchantMock.createMyProduct(input);
    const statusMap: Record<string, 'DRAFT' | 'PUBLISHED' | 'HIDDEN'> = {
      draft: 'DRAFT',
      published: 'PUBLISHED',
      hidden: 'HIDDEN',
    };
    const { data } = await http.post('/merchant/products', {
      name: input.name,
      description: input.description || '',
      category_id: input.category_id,
      status: input.status ? statusMap[input.status] ?? 'DRAFT' : 'DRAFT',
      images: input.image_url ? [{ image_url: input.image_url, sort_order: 0 }] : undefined,
      variants: input.variants.map((v) => ({
        label: v.label,
        price: v.price,
        stock_quantity: v.stock_quantity,
      })),
    });
    return mapProductFromBackend(data.data);
  },

  async updateMyProduct(
    id: string,
    patch: {
      name?: string;
      category_id?: string;
      description?: string;
      status?: Product['status'];
      image_url?: string;
    }
  ): Promise<Product> {
    if (isMockActive()) return merchantMock.updateMyProduct(id, patch);
    const statusMap: Record<string, 'DRAFT' | 'PUBLISHED' | 'HIDDEN'> = {
      draft: 'DRAFT',
      published: 'PUBLISHED',
      hidden: 'HIDDEN',
    };
    const body: Record<string, unknown> = {};
    if (patch.category_id !== undefined) body.category_id = patch.category_id;
    if (patch.name !== undefined) body.name = patch.name;
    if (patch.description !== undefined) body.description = patch.description;
    if (patch.status !== undefined) body.status = statusMap[patch.status] ?? 'DRAFT';
    if (patch.image_url !== undefined) {
      body.images = patch.image_url.trim()
        ? [{ image_url: patch.image_url.trim(), sort_order: 0 }]
        : [];
    }

    const { data } = await http.patch(`/merchant/products/${id}`, body);
    return mapProductFromBackend(data.data);
  },

  async deleteMyProduct(id: string): Promise<void> {
    if (isMockActive()) return merchantMock.deleteMyProduct(id);
    await http.delete(`/merchant/products/${id}`);
  },

  async createMyVariant(
    productId: string,
    input: { label: string; price: number; stock_quantity: number }
  ): Promise<ProductVariant> {
    if (isMockActive()) return merchantMock.createMyVariant(productId, input);
    const { data } = await http.post(`/merchant/products/${productId}/variants`, {
      label: input.label,
      price: input.price,
      stock_quantity: input.stock_quantity,
    });
    return mapVariantFromBackend(data.data, productId);
  },

  async updateMyVariant(
    variantId: string,
    patch: { label?: string; price?: number; stock_quantity?: number; is_active?: boolean }
  ): Promise<ProductVariant> {
    if (isMockActive()) return merchantMock.updateMyVariant(variantId, patch);
    const { data } = await http.patch(`/merchant/variants/${variantId}`, {
      label: patch.label,
      price: patch.price,
      stock_quantity: patch.stock_quantity,
      is_active: patch.is_active,
    });
    return mapVariantFromBackend(data.data);
  },

  async getMerchantOrders(): Promise<Order[]> {
    if (isMockActive()) return merchantMock.getMerchantOrders();
    const { data } = await http.get('/merchant/orders');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapOrderFromBackend);
  },
};
