import { Errors } from '../../lib/errors.js';
import { wishlistRepository } from './wishlist.repository.js';

export class WishlistService {
  async getWishlist(userId: string) {
    const items = await wishlistRepository.findUserWishlist(userId);

    return items.map((w) => {
      const p = w.product;
      const minPrice =
        p.variants.length > 0 ? Math.min(...p.variants.map((v) => Number(v.price))) : 0;
      const maxPrice =
        p.variants.length > 0 ? Math.max(...p.variants.map((v) => Number(v.price))) : 0;
      const totalStock = p.variants.reduce((sum, v) => sum + v.stockQuantity, 0);
      const ratings = p.reviews.map((r) => r.rating);
      const avgRating =
        ratings.length > 0 ? ratings.reduce((sum, r) => sum + r, 0) / ratings.length : 0;

      return {
        id: w.id,
        product: {
          id: p.id,
          store_id: p.storeId,
          category_id: p.categoryId,
          name: p.name,
          slug: p.slug,
          description: p.description,
          status: p.status,
          min_price: minPrice,
          max_price: maxPrice,
          total_stock: totalStock,
          rating: Math.round(avgRating * 10) / 10,
          review_count: ratings.length,
          created_at: p.createdAt.toISOString(),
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
          image_url: p.images[0]?.imageUrl || '',
          variants: p.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            label: v.label,
            price: Number(v.price),
            stock_quantity: v.stockQuantity,
            is_active: v.isActive,
          })),
        },
        created_at: w.createdAt.toISOString(),
      };
    });
  }

  async addToWishlist(userId: string, productId: string) {
    const product = await wishlistRepository.findProductWithStore(productId);
    if (
      !product ||
      product.status !== 'PUBLISHED' ||
      !product.store ||
      product.store.status !== 'ACTIVE'
    ) {
      throw Errors.notFound('Produk tidak ditemukan atau tidak tersedia.');
    }

    const item = await wishlistRepository.upsertWishlistItem(userId, productId);
    return { id: item.id, product_id: item.productId };
  }

  async removeFromWishlist(userId: string, productId: string) {
    await wishlistRepository.deleteWishlistItem(userId, productId);
    return { success: true };
  }
}

export const wishlistService = new WishlistService();
