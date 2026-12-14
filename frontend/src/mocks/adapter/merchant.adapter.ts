import type { Order, Product, ProductVariant, Store } from '../../types/index.js';
import { delay } from '../../utils/format.js';
import { attachStore, currentSession } from './mock-auth.js';
import {
  allOrders,
  allProducts,
  allStores,
  extraProducts,
  extraStores,
  myStore,
  persistProduct,
  persistStock,
  persistStore,
  saveExtraProducts,
  saveExtraStores,
  seedCategories,
  slugify,
  uniqueStoreSlug,
} from './mock-db.js';

export const merchantMock = {
  async getMyStore(): Promise<Store | null> {
    await delay(30);
    const s = myStore();
    return s ? { ...s } : null;
  },

  async createMyStore(input: {
    name: string;
    description?: string;
    logo_url?: string;
    pickup_location: string;
    delivery_available: boolean;
    delivery_fee: number;
  }): Promise<Store> {
    await delay(60);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk jadi merchant.');
    if (myStore()) throw new Error('Akun ini sudah memiliki toko — 1 akun hanya 1 toko.');
    const name = input.name.trim();
    if (name.length < 3) throw new Error('Nama toko minimal 3 karakter.');
    const pickup = input.pickup_location.trim();
    if (!pickup) throw new Error('Lokasi pickup wajib diisi.');
    const fee = Math.floor(Number(input.delivery_fee));
    if (!Number.isFinite(fee) || fee < 0) throw new Error('Biaya antar tidak valid.');
    const logo = input.logo_url?.trim() ?? '';
    const slug = uniqueStoreSlug(slugify(name));
    const store: Store = {
      id: `store-${Date.now()}`,
      owner_id: me.id,
      name,
      slug,
      description: input.description?.trim() || 'Toko merchant SOUQNA.',
      ...(logo ? { logo_url: logo } : {}),
      pickup_location: pickup,
      delivery_available: input.delivery_available,
      delivery_fee: input.delivery_available ? fee : 0,
      status: 'active',
    };
    extraStores().push(store);
    saveExtraStores();
    attachStore(store.id);
    return { ...store };
  },

  async updateMyStore(patch: {
    name?: string;
    description?: string;
    logo_url?: string;
    pickup_location?: string;
    delivery_available?: boolean;
    delivery_fee?: number;
  }): Promise<Store> {
    await delay(50);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    if (patch.name !== undefined) {
      const name = patch.name.trim();
      if (name.length < 3) throw new Error('Nama toko minimal 3 karakter.');
      s.name = name;
    }
    if (patch.description !== undefined) s.description = patch.description.trim();
    if (patch.logo_url !== undefined) {
      if (patch.logo_url.trim()) s.logo_url = patch.logo_url.trim();
      else delete s.logo_url;
    }
    if (patch.pickup_location !== undefined) {
      if (!patch.pickup_location.trim()) throw new Error('Lokasi pickup wajib diisi.');
      s.pickup_location = patch.pickup_location.trim();
    }
    if (patch.delivery_available !== undefined) s.delivery_available = patch.delivery_available;
    if (patch.delivery_fee !== undefined) {
      const fee = Math.floor(Number(patch.delivery_fee));
      if (!Number.isFinite(fee) || fee < 0) throw new Error('Biaya antar tidak valid.');
      s.delivery_fee = fee;
    }
    if (!s.delivery_available) s.delivery_fee = 0;
    persistStore(s);
    return { ...s };
  },

  async getMyProducts(): Promise<Product[]> {
    await delay(40);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    return allProducts()
      .filter((p) => p.store_id === s.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((p) => ({ ...p, variants: p.variants.map((v) => ({ ...v })) }));
  },

  async createMyProduct(input: {
    name: string;
    category_id: string;
    description?: string;
    status?: Product['status'];
    image_url?: string;
    variants: { label: string; price: number; stock_quantity: number }[];
  }): Promise<Product> {
    await delay(60);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    const name = input.name.trim();
    if (name.length < 3) throw new Error('Nama produk minimal 3 karakter.');
    if (!seedCategories.some((c) => c.id === input.category_id && c.is_active)) {
      throw new Error('Kategori tidak valid.');
    }
    const status = input.status ?? 'draft';
    if (!['draft', 'published', 'hidden'].includes(status)) {
      throw new Error('Status tidak valid (draft/published/hidden).');
    }
    if (!input.variants || input.variants.length === 0) {
      throw new Error('Produk minimal punya 1 varian.');
    }

    const now = new Date().toISOString();
    const id = `prod-${Date.now()}`;
    const variants: ProductVariant[] = input.variants.map((v, i) => {
      const label = v.label.trim();
      if (!label) throw new Error(`Varian ke-${i + 1}: label wajib diisi.`);
      const price = Math.floor(Number(v.price));
      const stock = Math.floor(Number(v.stock_quantity));
      if (!Number.isFinite(price) || price < 0) throw new Error(`Varian "${label}": harga tidak valid.`);
      if (!Number.isFinite(stock) || stock < 0) throw new Error(`Varian "${label}": stok tidak valid.`);
      return {
        id: `var-${Date.now()}-${i}`,
        product_id: id,
        label,
        options: { varian: label },
        price,
        stock_quantity: stock,
        is_active: true,
      };
    });

    const p: Product = {
      id,
      store_id: s.id,
      category_id: input.category_id,
      name,
      slug: `${slugify(name)}-${id.slice(-4)}`,
      description: input.description?.trim() || '-',
      status,
      image_url: input.image_url?.trim() || `https://picsum.photos/seed/${id}/600/600`,
      variants,
      created_at: now,
    };
    extraProducts().push(p);
    saveExtraProducts();
    return { ...p, variants: p.variants.map((v) => ({ ...v })) };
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
    await delay(50);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    const p = allProducts().find((x) => x.id === id);
    if (!p) throw new Error('Produk tidak ditemukan.');
    if (p.store_id !== s.id) throw new Error('Bukan produk tokomu — tidak bisa diubah.');
    if (patch.name !== undefined) {
      if (patch.name.trim().length < 3) throw new Error('Nama produk minimal 3 karakter.');
      p.name = patch.name.trim();
    }
    if (patch.category_id !== undefined) {
      if (!seedCategories.some((c) => c.id === patch.category_id && c.is_active)) {
        throw new Error('Kategori tidak valid.');
      }
      p.category_id = patch.category_id;
    }
    if (patch.description !== undefined) p.description = patch.description.trim();
    if (patch.status !== undefined) {
      if (!['draft', 'published', 'hidden'].includes(patch.status)) {
        throw new Error('Status tidak valid (draft/published/hidden).');
      }
      p.status = patch.status;
    }
    if (patch.image_url !== undefined && patch.image_url.trim()) {
      p.image_url = patch.image_url.trim();
    }
    persistProduct(p);
    return { ...p, variants: p.variants.map((v) => ({ ...v })) };
  },

  async deleteMyProduct(id: string): Promise<void> {
    await delay(50);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    const p = allProducts().find((x) => x.id === id);
    if (!p) throw new Error('Produk tidak ditemukan.');
    if (p.store_id !== s.id) throw new Error('Bukan produk tokomu — tidak bisa dihapus.');
    const extras = extraProducts();
    const i = extras.findIndex((x) => x.id === id);
    if (i >= 0) {
      extras.splice(i, 1);
      saveExtraProducts();
    } else {
      p.status = 'hidden';
      persistProduct(p);
    }
  },

  async createMyVariant(
    productId: string,
    input: { label: string; price: number; stock_quantity: number }
  ): Promise<ProductVariant> {
    await delay(50);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    const p = allProducts().find((x) => x.id === productId);
    if (!p) throw new Error('Produk tidak ditemukan.');
    if (p.store_id !== s.id) throw new Error('Bukan produk tokomu.');
    const label = input.label.trim();
    if (!label) throw new Error('Label varian wajib diisi.');
    const price = Math.floor(Number(input.price));
    const stock = Math.floor(Number(input.stock_quantity));
    if (!Number.isFinite(price) || price < 0) throw new Error('Harga tidak valid.');
    if (!Number.isFinite(stock) || stock < 0) throw new Error('Stok tidak valid.');
    const v: ProductVariant = {
      id: `var-${Date.now()}`,
      product_id: p.id,
      label,
      options: { varian: label },
      price,
      stock_quantity: stock,
      is_active: true,
    };
    p.variants.push(v);
    persistProduct(p);
    persistStock();
    saveExtraProducts();
    return { ...v };
  },

  async updateMyVariant(
    variantId: string,
    patch: { label?: string; price?: number; stock_quantity?: number; is_active?: boolean }
  ): Promise<ProductVariant> {
    await delay(50);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    const p = allProducts().find((x) => x.variants.some((v) => v.id === variantId));
    if (!p) throw new Error('Varian tidak ditemukan.');
    if (p.store_id !== s.id) throw new Error('Bukan produk tokomu.');
    const v = p.variants.find((x) => x.id === variantId)!;
    if (patch.label !== undefined) {
      if (!patch.label.trim()) throw new Error('Label varian wajib diisi.');
      v.label = patch.label.trim();
    }
    if (patch.price !== undefined) {
      const price = Math.floor(Number(patch.price));
      if (!Number.isFinite(price) || price < 0) throw new Error('Harga tidak valid.');
      v.price = price;
    }
    if (patch.stock_quantity !== undefined) {
      const stock = Math.floor(Number(patch.stock_quantity));
      if (!Number.isFinite(stock) || stock < 0) throw new Error('Stok tidak valid.');
      v.stock_quantity = stock;
    }
    if (patch.is_active !== undefined) v.is_active = patch.is_active;
    persistProduct(p);
    persistStock();
    saveExtraProducts();
    return { ...v };
  },

  async getMerchantOrders(): Promise<Order[]> {
    await delay();
    const me = currentSession();
    if (!me) throw new Error('Wajib login.');
    const mine = allStores().filter((s) => s.owner_id === me.id).map((s) => s.id);
    return allOrders().filter((o) => mine.includes(o.store_id));
  },
};
