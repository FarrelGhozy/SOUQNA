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

      return {
        id: w.id,
        product: {
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          status: p.status,
          min_price: minPrice,
          max_price: maxPrice,
          store: p.store,
          image_url: p.images[0]?.imageUrl || null,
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
