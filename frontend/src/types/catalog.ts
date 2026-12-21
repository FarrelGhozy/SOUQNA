export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  is_active: boolean;
}

export type StoreStatus = 'active' | 'inactive' | 'suspended';

export interface Store {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string;
  logo_url?: string;
  pickup_location: string;
  delivery_available: boolean;
  delivery_fee: number;
  status: StoreStatus;
}

export type ProductStatus = 'draft' | 'published' | 'hidden' | 'suspended';

export interface ProductVariant {
  id: string;
  product_id: string;
  sku?: string;
  label: string;
  options: Record<string, string>;
  price: number;
  stock_quantity: number;
  is_active: boolean;
}

export interface Product {
  id: string;
  store_id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string;
  status: ProductStatus;
  image_url: string;
  rating?: number;
  review_count?: number;
  variants: ProductVariant[];
  created_at: string;
}

export type ProductSort = 'terbaru' | 'termurah' | 'termahal' | 'nama';

export interface ProductQuery {
  q?: string;
  categoryId?: string;
  storeId?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: ProductSort;
  page?: number;
  limit?: number;
}
