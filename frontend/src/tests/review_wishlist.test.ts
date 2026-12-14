import { describe, expect, it } from 'bun:test';
import { reviewsService } from '../services/reviews.service.js';
import { wishlistService } from '../services/wishlist.service.js';
import { loginAs, logout } from '../mocks/adapter/mock-auth.js';

describe('Review & Wishlist Business Rules', () => {
  it('requires authentication to add to wishlist', async () => {
    logout();
    await expect(wishlistService.addToWishlist('prod-01')).rejects.toThrow('Wajib login');
  });

  it('allows logged in buyer to add and remove from wishlist', async () => {
    loginAs('buyer');
    await wishlistService.addToWishlist('prod-01');
    const isWished = await wishlistService.isWishlisted('prod-01');
    expect(isWished).toBe(true);

    await wishlistService.removeFromWishlist('prod-01');
    const isStillWished = await wishlistService.isWishlisted('prod-01');
    expect(isStillWished).toBe(false);
  });

  it('requires authentication to submit review', async () => {
    logout();
    await expect(reviewsService.createReview('oi-01', 5, 'Bagus')).rejects.toThrow('Wajib login');
  });

  it('enforces one review per order item rule', async () => {
    loginAs('buyer');
    await expect(reviewsService.createReview('oi-01', 5, 'Bagus')).rejects.toThrow(
      'Sudah memberi ulasan'
    );
  });
});
