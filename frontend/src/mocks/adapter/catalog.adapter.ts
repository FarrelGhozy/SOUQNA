import type { Category, Paged, Product, ProductQuery, Store } from '../../types/index.js';
import { delay } from '../../utils/format.js';
import { productMinPrice } from '../../utils/pricing.js';
import { currentSession } from './mock-auth.js';
import { activeStoreIds, allCategories, allProducts, allReviews, allStores } from './mock-db.js';

function attachMockRating(product: Product): Product {
  const matching = allReviews().filter((r) => r.product_id === product.id);
  if (matching.length === 0) {
    return { ...product, rating: 0, review_count: 0 };
  }
  const avg = matching.reduce((sum, r) => sum + r.rating, 0) / matching.length;
  return {
    ...product,
    rating: Math.round(avg * 10) / 10,
    review_count: matching.length,
  };
}

export const catalogMock = {
  async getCategories(): Promise<Category[]> {
    await delay();
    return allCategories().filter((c) => c.is_active);
  },

  async getStores(): Promise<Store[]> {
    await delay();
    return allStores().filter((s) => s.status === 'active');
  },

  async getProducts(params: ProductQuery = {}): Promise<Paged<Product>> {
    await delay();
    const active = activeStoreIds();
    const list = allProducts().filter((p) => {
      if (p.status !== 'published') return false;
      if (!active.has(p.store_id)) return false;
      if (params.categoryId && p.category_id !== params.categoryId) return false;
      if (params.storeId && p.store_id !== params.storeId) return false;
      if (params.q) {
        const q = params.q.toLowerCase();
        const hay = `${p.name} ${p.description} ${p.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const minP = params.minPrice != null ? Math.max(0, params.minPrice) : null;
      const maxP = params.maxPrice != null ? Math.max(0, params.maxPrice) : null;
      if (minP != null || maxP != null) {
        const matches = p.variants.some((v) => {
          if (!v.is_active) return false;
          if (minP != null && v.price < minP) return false;
          if (maxP != null && v.price > maxP) return false;
          return true;
        });
        if (!matches) return false;
      }
      return true;
    });

    const sort = params.sort ?? 'terbaru';
    const sorted = [...list].sort((a, b) => {
      if (sort === 'termurah') return productMinPrice(a) - productMinPrice(b);
      if (sort === 'termahal') return productMinPrice(b) - productMinPrice(a);
      if (sort === 'nama') return a.name.localeCompare(b.name, 'id');
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    const limit = Math.min(Math.max(params.limit ?? 12, 1), 50);
    const page = Math.max(params.page ?? 1, 1);
    const total = sorted.length;
    const data = sorted.slice((page - 1) * limit, page * limit).map(attachMockRating);
    return { data, total, page, limit };
  },

  async getProduct(id: string): Promise<Product | null> {
    await delay();
    const p = allProducts().find((item) => item.id === id);
    if (!p) return null;
    const store = allStores().find((s) => s.id === p.store_id);
    const me = currentSession();
    const isOwnerOrAdmin = me?.id === store?.owner_id || me?.role === 'admin';
    if (!isOwnerOrAdmin && (p.status !== 'published' || !store || store.status !== 'active')) {
      return null;
    }
    return attachMockRating(p);
  },

  async getStore(id: string): Promise<Store | null> {
    await delay();
    const s = allStores().find((item) => item.id === id);
    if (!s) return null;
    const me = currentSession();
    const isOwnerOrAdmin = me?.id === s.owner_id || me?.role === 'admin';
    if (!isOwnerOrAdmin && s.status !== 'active') {
      return null;
    }
    return s;
  },

  async getStoreProducts(storeId: string): Promise<Product[]> {
    await delay();
    const store = allStores().find((s) => s.id === storeId);
    const me = currentSession();
    const isOwnerOrAdmin = me?.id === store?.owner_id || me?.role === 'admin';
    if (!isOwnerOrAdmin && (!store || store.status !== 'active')) {
      return [];
    }
    return allProducts()
      .filter((p) => p.store_id === storeId && (isOwnerOrAdmin || p.status === 'published'))
      .map(attachMockRating);
  },
};
