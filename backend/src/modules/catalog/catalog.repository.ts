import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';

const productListInclude = {
  store: {
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      pickupLocation: true,
    },
  },
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  images: {
    orderBy: { sortOrder: 'asc' as const },
  },
  variants: {
    where: { isActive: true },
    orderBy: { price: 'asc' as const },
  },
  reviews: {
    select: { rating: true },
  },
} satisfies Prisma.ProductInclude;

export type CatalogProductListRecord = Prisma.ProductGetPayload<{
  include: typeof productListInclude;
}>;

const productDetailInclude = {
  store: {
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      logoUrl: true,
      pickupLocation: true,
      deliveryAvailable: true,
      deliveryFee: true,
      status: true,
    },
  },
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  images: {
    orderBy: { sortOrder: 'asc' as const },
  },
  variants: {
    where: { isActive: true },
    orderBy: { price: 'asc' as const },
  },
  reviews: {
    select: {
      id: true,
      rating: true,
      reviewText: true,
      displayNameSnapshot: true,
      createdAt: true,
    },
  },
} satisfies Prisma.ProductInclude;

export type CatalogProductDetailRecord = Prisma.ProductGetPayload<{
  include: typeof productDetailInclude;
}>;

export const catalogRepository = {
  findActiveCategories() {
    return prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  },

  findAllPublishedProducts(where: Prisma.ProductWhereInput): Promise<CatalogProductListRecord[]> {
    return prisma.product.findMany({
      where,
      include: productListInclude,
    });
  },

  async findPaginatedPublishedProducts(
    where: Prisma.ProductWhereInput,
    skip: number,
    take: number
  ): Promise<{ totalItems: number; items: CatalogProductListRecord[] }> {
    const orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: 'desc' };
    const [totalItems, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        skip,
        take,
        orderBy,
        include: productListInclude,
      }),
    ]);

    return { totalItems, items };
  },

  findProductByIdOrSlug(idOrSlug: string): Promise<CatalogProductDetailRecord | null> {
    return prisma.product.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      },
      include: productDetailInclude,
    });
  },

  findProductReviews(productId: string) {
    return prisma.review.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        rating: true,
        reviewText: true,
        displayNameSnapshot: true,
        createdAt: true,
      },
    });
  },

  findActiveStores() {
    return prisma.store.findMany({
      where: { status: 'ACTIVE' },
      include: {
        _count: {
          select: {
            products: {
              where: { status: 'PUBLISHED' },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  },

  findStoreByIdOrSlug(idOrSlug: string) {
    return prisma.store.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      },
      include: {
        _count: {
          select: {
            products: {
              where: { status: 'PUBLISHED' },
            },
          },
        },
      },
    });
  },

  findPublishedProductsForSitemap() {
    return prisma.product.findMany({
      where: {
        status: 'PUBLISHED',
        store: { status: 'ACTIVE' },
      },
      select: {
        id: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  },

  findActiveStoresForSitemap() {
    return prisma.store.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  },
};
