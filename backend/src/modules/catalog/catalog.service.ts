import { prisma } from '../../config/db.js';
import { AppError } from '../../utils/response.js';

export interface ProductQueryFilters {
  q?: string;
  categoryId?: string;
  storeId?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'latest' | 'price_asc' | 'price_desc' | 'rating';
  page?: number;
  limit?: number;
}

export class CatalogService {
  async getCategories() {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });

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

    const where: any = {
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

    // Filter price based on variants
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      const priceFilter: any = {};
      if (filters.minPrice !== undefined) priceFilter.gte = filters.minPrice;
      if (filters.maxPrice !== undefined) priceFilter.lte = filters.maxPrice;

      where.variants = {
        some: {
          price: priceFilter,
          isActive: true,
        },
      };
    }

    const isCustomSort = filters.sort === 'price_asc' || filters.sort === 'price_desc' || filters.sort === 'rating';

    let totalItems = 0;
    let products: any[] = [];

    if (isCustomSort) {
      products = await prisma.product.findMany({
        where,
        include: {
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
            orderBy: { sortOrder: 'asc' },
          },
          variants: {
            where: { isActive: true },
            orderBy: { price: 'asc' },
          },
          reviews: {
            select: { rating: true },
          },
        },
      });
      totalItems = products.length;
    } else {
      const orderBy: any = { createdAt: 'desc' };
      const [count, list] = await Promise.all([
        prisma.product.count({ where }),
        prisma.product.findMany({
          where,
          skip,
          take: limit,
          orderBy,
          include: {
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
              orderBy: { sortOrder: 'asc' },
            },
            variants: {
              where: { isActive: true },
              orderBy: { price: 'asc' },
            },
            reviews: {
              select: { rating: true },
            },
          },
        }),
      ]);
      totalItems = count;
      products = list;
    }

    const formatted = products.map((p) => {
      const ratings = p.reviews.map((r: any) => r.rating);
      const avgRating = ratings.length > 0 ? ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length : 0;
      const minPrice = p.variants.length > 0 ? Math.min(...p.variants.map((v: any) => Number(v.price))) : 0;
      const maxPrice = p.variants.length > 0 ? Math.max(...p.variants.map((v: any) => Number(v.price))) : 0;
      const totalStock = p.variants.reduce((acc: number, v: any) => acc + v.stockQuantity, 0);

      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        status: p.status,
        min_price: minPrice,
        max_price: maxPrice,
        total_stock: totalStock,
        rating: Math.round(avgRating * 10) / 10,
        review_count: ratings.length,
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
        images: p.images.map((img: any) => ({
          id: img.id,
          image_url: img.imageUrl,
          sort_order: img.sortOrder,
        })),
        variants: p.variants.map((v: any) => ({
          id: v.id,
          sku: v.sku,
          label: v.label,
          price: Number(v.price),
          stock_quantity: v.stockQuantity,
          options_json: v.optionsJson ? JSON.parse(v.optionsJson) : null,
        })),
      };
    });

    let items = formatted;
    if (isCustomSort) {
      if (filters.sort === 'price_asc') {
        items.sort((a, b) => a.min_price - b.min_price);
      } else if (filters.sort === 'price_desc') {
        items.sort((a, b) => b.min_price - a.min_price);
      } else if (filters.sort === 'rating') {
        items.sort((a, b) => b.rating - a.rating);
      }
      items = items.slice(skip, skip + limit);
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
    const product = await prisma.product.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      },
      include: {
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
          orderBy: { sortOrder: 'asc' },
        },
        variants: {
          where: { isActive: true },
          orderBy: { price: 'asc' },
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
      },
    });

    if (!product || product.status !== 'PUBLISHED' || product.store.status !== 'ACTIVE') {
      throw new AppError(404, 'NOT_FOUND', 'Produk tidak ditemukan atau tidak tersedia.');
    }

    const ratings = product.reviews.map((r) => r.rating);
    const avgRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
    const minPrice =
      product.variants.length > 0 ? Math.min(...product.variants.map((v) => Number(v.price))) : 0;
    const maxPrice =
      product.variants.length > 0 ? Math.max(...product.variants.map((v) => Number(v.price))) : 0;
    const totalStock = product.variants.reduce((acc, v) => acc + v.stockQuantity, 0);

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      status: product.status,
      min_price: minPrice,
      max_price: maxPrice,
      total_stock: totalStock,
      rating: Math.round(avgRating * 10) / 10,
      review_count: ratings.length,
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
      images: product.images.map((img) => ({
        id: img.id,
        image_url: img.imageUrl,
        sort_order: img.sortOrder,
      })),
      variants: product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        label: v.label,
        price: Number(v.price),
        stock_quantity: v.stockQuantity,
        options_json: v.optionsJson ? JSON.parse(v.optionsJson) : null,
      })),
    };
  }

  async getProductReviews(productId: string) {
    const reviews = await prisma.review.findMany({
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

    return reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      review_text: r.reviewText,
      display_name: r.displayNameSnapshot || 'Civitas UNIDA',
      created_at: r.createdAt.toISOString(),
    }));
  }

  async getStores() {
    const stores = await prisma.store.findMany({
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
    const store = await prisma.store.findFirst({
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

    if (!store || store.status !== 'ACTIVE') {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko tidak ditemukan atau tidak aktif.');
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
