import type { Prisma } from '@prisma/client';
import { Errors } from '../../lib/errors.js';
import {
  catalogRepository,
  type CatalogProductDetailRecord,
  type CatalogProductListRecord,
} from './catalog.repository.js';

export type ProductSortOption = 'latest' | 'price_asc' | 'price_desc' | 'rating';

export interface ProductQueryFilters {
  q?: string;
  categoryId?: string;
  storeId?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: ProductSortOption;
  page?: number;
  limit?: number;
}

export function parseProductSort(sort?: string): ProductSortOption | undefined {
  if (sort === 'latest' || sort === 'price_asc' || sort === 'price_desc' || sort === 'rating') {
    return sort;
  }
  return undefined;
}

function parseVariantOptionsJson(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function computeProductAggregates(
  ratings: number[],
  variants: Array<{ price: Prisma.Decimal | number; stockQuantity: number }>
) {
  const avgRating =
    ratings.length > 0 ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : 0;
  const minPrice = variants.length > 0 ? Math.min(...variants.map((v) => Number(v.price))) : 0;
  const maxPrice = variants.length > 0 ? Math.max(...variants.map((v) => Number(v.price))) : 0;
  const totalStock = variants.reduce((sum, v) => sum + v.stockQuantity, 0);

  return {
    min_price: minPrice,
    max_price: maxPrice,
    total_stock: totalStock,
    rating: Math.round(avgRating * 10) / 10,
    review_count: ratings.length,
  };
}

function mapProductImages(images: Array<{ id: string; imageUrl: string; sortOrder: number }>) {
  return images.map((img) => ({
    id: img.id,
    image_url: img.imageUrl,
    sort_order: img.sortOrder,
  }));
}

function mapProductVariants(
  variants: Array<{
    id: string;
    sku: string | null;
    label: string;
    price: Prisma.Decimal | number;
    stockQuantity: number;
    optionsJson: string | null;
  }>
) {
  return variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    label: v.label,
    price: Number(v.price),
    stock_quantity: v.stockQuantity,
    options_json: parseVariantOptionsJson(v.optionsJson),
  }));
}

function mapCatalogProductSummary(p: CatalogProductListRecord) {
  const ratings = p.reviews.map((r) => r.rating);
  const aggregates = computeProductAggregates(ratings, p.variants);

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    status: p.status,
    ...aggregates,
    created_at: p.createdAt.toISOString(),
    image_url: p.images[0]?.imageUrl || '',
    store: {
      id: p.store.id,
      name: p.store.name,
      slug: p.store.slug,
      logo_url: p.store.logoUrl,
      pickup_location: p.store.pickupLocation,
    },
    category: {
      id: p.category.id,
      name: p.category.name,
      slug: p.category.slug,
    },
    images: mapProductImages(p.images),
    variants: mapProductVariants(p.variants),
  };
}

function mapCatalogProductDetail(product: CatalogProductDetailRecord) {
  const ratings = product.reviews.map((r) => r.rating);
  const aggregates = computeProductAggregates(ratings, product.variants);

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    status: product.status,
    ...aggregates,
    created_at: product.createdAt.toISOString(),
    image_url: product.images[0]?.imageUrl || '',
    store: {
      id: product.store.id,
      name: product.store.name,
      slug: product.store.slug,
      description: product.store.description,
      logo_url: product.store.logoUrl,
      pickup_location: product.store.pickupLocation,
      delivery_available: product.store.deliveryAvailable,
      delivery_fee: Number(product.store.deliveryFee),
      status: product.store.status,
    },
    category: {
      id: product.category.id,
      name: product.category.name,
      slug: product.category.slug,
    },
    images: mapProductImages(product.images),
    variants: mapProductVariants(product.variants),
  };
}

export class CatalogService {
  async getCategories() {
    const categories = await catalogRepository.findActiveCategories();

    return categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      is_active: c.isActive,
    }));
  }

  async getProducts(filters: ProductQueryFilters) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(50, Math.max(1, filters.limit || 12));
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      status: 'PUBLISHED',
      store: {
        status: 'ACTIVE',
      },
    };

    if (filters.q?.trim()) {
      const search = filters.q.trim();
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
        { store: { name: { contains: search } } },
      ];
    }

    if (filters.categoryId) {
      where.categoryId = filters.categoryId;
    }

    if (filters.storeId) {
      where.storeId = filters.storeId;
    }

    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      const priceFilter: Prisma.DecimalFilter<'ProductVariant'> = {};
      if (filters.minPrice !== undefined && !Number.isNaN(filters.minPrice)) {
        priceFilter.gte = filters.minPrice;
      }
      if (filters.maxPrice !== undefined && !Number.isNaN(filters.maxPrice)) {
        priceFilter.lte = filters.maxPrice;
      }

      where.variants = {
        some: {
          price: priceFilter,
          isActive: true,
        },
      };
    }

    const isCustomSort =
      filters.sort === 'price_asc' || filters.sort === 'price_desc' || filters.sort === 'rating';

    let totalItems = 0;
    let items: ReturnType<typeof mapCatalogProductSummary>[];

    if (isCustomSort) {
      const products = await catalogRepository.findAllPublishedProducts(where);
      totalItems = products.length;
      items = products.map(mapCatalogProductSummary);

      if (filters.sort === 'price_asc') {
        items.sort((a, b) => a.min_price - b.min_price);
      } else if (filters.sort === 'price_desc') {
        items.sort((a, b) => b.min_price - a.min_price);
      } else if (filters.sort === 'rating') {
        items.sort((a, b) => b.rating - a.rating);
      }
      items = items.slice(skip, skip + limit);
    } else {
      const paginated = await catalogRepository.findPaginatedPublishedProducts(where, skip, limit);
      totalItems = paginated.totalItems;
      items = paginated.items.map(mapCatalogProductSummary);
    }

    const totalPages = Math.ceil(totalItems / limit) || 1;

    return {
      items,
      meta: {
        page,
        limit,
        total_items: totalItems,
        total_pages: totalPages,
      },
    };
  }

  async getProductById(idOrSlug: string) {
    const product = await catalogRepository.findProductByIdOrSlug(idOrSlug);
    if (!product || product.status !== 'PUBLISHED' || product.store.status !== 'ACTIVE') {
      throw Errors.notFound('Produk tidak ditemukan atau tidak tersedia.');
    }

    return mapCatalogProductDetail(product);
  }

  async getProductReviews(productId: string) {
    const reviews = await catalogRepository.findProductReviews(productId);

    return reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      review_text: r.reviewText,
      display_name: r.displayNameSnapshot || 'Civitas UNIDA',
      created_at: r.createdAt.toISOString(),
    }));
  }

  async getStores() {
    const stores = await catalogRepository.findActiveStores();

    return stores.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      description: s.description,
      logo_url: s.logoUrl,
      pickup_location: s.pickupLocation,
      delivery_available: s.deliveryAvailable,
      delivery_fee: Number(s.deliveryFee),
      status: s.status,
      product_count: s._count.products,
    }));
  }

  async getStoreById(idOrSlug: string) {
    const store = await catalogRepository.findStoreByIdOrSlug(idOrSlug);
    if (!store || store.status !== 'ACTIVE') {
      throw Errors.notFound('Gerai toko tidak ditemukan atau tidak aktif.');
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
      product_count: store._count.products,
    };
  }
}

export const catalogService = new CatalogService();
