import type { Product } from '../types/index.js';

/** Membulatkan nominal ke kelipatan Rp 100 terdekat untuk kemudahan uang tunai COD. */
export function round100(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value / 100) * 100;
}

/** Mengambil harga terendah dari varian aktif suatu produk. */
export function productMinPrice(product: Product): number {
  const active = product.variants.filter((v) => v.is_active);
  const pool = active.length > 0 ? active : product.variants;
  if (pool.length === 0) return 0;
  return Math.min(...pool.map((v) => v.price));
}

/** Memeriksa apakah seluruh varian aktif produk habis stok. */
export function isProductOutOfStock(product: Product): boolean {
  const active = product.variants.filter((v) => v.is_active);
  if (active.length === 0) return true;
  return active.every((v) => v.stock_quantity <= 0);
}
