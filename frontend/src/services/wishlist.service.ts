import type { WishlistItem } from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import { mapWishlistItemFromBackend } from './mappers/social.mapper.js';
import { socialMock } from '../mocks/adapter/social.adapter.js';

export const wishlistService = {
  async getWishlist(): Promise<WishlistItem[]> {
    if (isMockActive()) return socialMock.getWishlist();
    const { data } = await http.get('/wishlist');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapWishlistItemFromBackend);
  },

  async isWishlisted(productId: string): Promise<boolean> {
    if (isMockActive()) return socialMock.isWishlisted(productId);
    const list = await this.getWishlist();
    return list.some((w) => w.product_id === productId);
  },

  async addToWishlist(productId: string): Promise<WishlistItem[]> {
    if (isMockActive()) return socialMock.addToWishlist(productId);
    await http.post(`/wishlist/${productId}`);
    return this.getWishlist();
  },

  async removeFromWishlist(productId: string): Promise<WishlistItem[]> {
    if (isMockActive()) return socialMock.removeFromWishlist(productId);
    await http.delete(`/wishlist/${productId}`);
    return this.getWishlist();
  },
};
