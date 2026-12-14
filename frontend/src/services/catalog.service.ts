import type { Category, Paged, Product, ProductQuery, Store } from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import {
  mapCategoryFromBackend,
  mapProductFromBackend,
  mapStoreFromBackend,
} from './mappers/catalog.mapper.js';
import { catalogMock } from '../mocks/adapter/catalog.adapter.js';

export const catalogService = {
  async getCategories(): Promise<Category[]> {
    if (isMockActive()) return catalogMock.getCategories();
    const { data } = await http.get('/categories');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapCategoryFromBackend);
  },

  async getStores(): Promise<Store[]> {
    if (isMockActive()) return catalogMock.getStores();
    const { data } = await http.get('/stores');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapStoreFromBackend);
  },

  async getProducts(params: ProductQuery = {}): Promise<Paged<Product>> {
    if (isMockActive()) return catalogMock.getProducts(params);

    let sortParam = 'latest';
    if (params.sort === 'termurah') sortParam = 'price_asc';
    else if (params.sort === 'termahal') sortParam = 'price_desc';
    else if (params.sort === 'nama') sortParam = 'latest';

    const qs: Record<string, string | number> = {
      sort: sortParam,
      page: params.page ?? 1,
      limit: params.limit ?? 12,
    };
    if (params.q) qs.q = params.q;
    if (params.categoryId) qs.category_id = params.categoryId;
    if (params.storeId) qs.store_id = params.storeId;
    if (params.minPrice != null) qs.min_price = params.minPrice;
    if (params.maxPrice != null) qs.max_price = params.maxPrice;

    const { data } = await http.get('/products', { params: qs });
    const rows = Array.isArray(data.data) ? data.data : [];
    let items = rows.map(mapProductFromBackend);
    if (params.sort === 'nama') {
      items = [...items].sort((a, b) => a.name.localeCompare(b.name, 'id'));
    }
    const meta = (data.meta ?? {}) as Record<string, unknown>;
    return {
      data: items,
      total: Number(meta.total_items ?? items.length),
      page: Number(meta.page ?? 1),
      limit: Number(meta.limit ?? 12),
    };
  },

  async getProduct(id: string): Promise<Product | null> {
    if (isMockActive()) return catalogMock.getProduct(id);
    try {
      const { data } = await http.get(`/products/${id}`);
      return data.data ? mapProductFromBackend(data.data) : null;
    } catch {
      return null;
    }
  },

  async getStore(id: string): Promise<Store | null> {
    if (isMockActive()) return catalogMock.getStore(id);
    try {
      const { data } = await http.get(`/stores/${id}`);
      return data.data ? mapStoreFromBackend(data.data) : null;
    } catch {
      return null;
    }
  },

  async getStoreProducts(storeId: string): Promise<Product[]> {
    if (isMockActive()) return catalogMock.getStoreProducts(storeId);
    const { data } = await http.get(`/stores/${storeId}/products`);
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapProductFromBackend);
  },
};
