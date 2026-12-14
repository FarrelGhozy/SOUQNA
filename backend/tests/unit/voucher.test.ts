import { DiscountType } from '@prisma/client';
import { describe, expect, it } from 'bun:test';
import {
  allocateStoreDiscounts,
  calculateVoucherDiscount,
  round100,
  type VoucherCandidate,
} from '../../src/modules/checkout/checkout.pricing.js';

function makeVoucher(overrides: Partial<VoucherCandidate> = {}): VoucherCandidate {
  const now = Date.now();
  return {
    code: 'PROMO',
    description: 'Promo Kampus',
    discountType: DiscountType.PERCENTAGE,
    discountValue: 10,
    minimumSubtotal: 0,
    maximumDiscount: null,
    usageLimit: null,
    usedCount: 0,
    startsAt: new Date(now - 60_000),
    endsAt: new Date(now + 60_000),
    isActive: true,
    ...overrides,
  };
}

describe('Unit Test: Voucher & Rounding Logic', () => {
  describe('round100() helper', () => {
    it('membulatkan angka ke kelipatan 100 terdekat secara akurat', () => {
      expect(round100(123)).toBe(100);
      expect(round100(149)).toBe(100);
      expect(round100(150)).toBe(200);
      expect(round100(199)).toBe(200);
      expect(round100(2500)).toBe(2500);
      expect(round100(2549)).toBe(2500);
      expect(round100(2550)).toBe(2600);
      expect(round100(0)).toBe(0);
    });
  });

  describe('calculateVoucherDiscount()', () => {
    it('menghitung diskon persentase dan membulatkan ke kelipatan 100', () => {
      const discount = calculateVoucherDiscount(makeVoucher({ discountValue: 10 }), 75350);
      expect(discount).toBe(7500);
      expect(discount % 100).toBe(0);
    });

    it('menerapkan batasan maximum_discount jika diskon persentase melebihi pagu', () => {
      const discount = calculateVoucherDiscount(
        makeVoucher({ discountValue: 20, maximumDiscount: 25000 }),
        500000
      );
      expect(discount).toBe(25000);
    });

    it('menghitung diskon FIXED_AMOUNT dan tidak pernah melebihi subtotal', () => {
      const fixedVoucher = makeVoucher({
        discountType: DiscountType.FIXED_AMOUNT,
        discountValue: 25000,
      });
      expect(calculateVoucherDiscount(fixedVoucher, 100000)).toBe(25000);
      expect(calculateVoucherDiscount(fixedVoucher, 10000)).toBe(10000);
    });

    it('menolak voucher nonaktif, kedaluwarsa, kuota habis, atau di bawah minimum subtotal', () => {
      const now = new Date();
      expect(() =>
        calculateVoucherDiscount(makeVoucher({ isActive: false }), 50000, now)
      ).toThrow();
      expect(() =>
        calculateVoucherDiscount(
          makeVoucher({ endsAt: new Date(now.getTime() - 1000) }),
          50000,
          now
        )
      ).toThrow();
      expect(() =>
        calculateVoucherDiscount(makeVoucher({ usageLimit: 5, usedCount: 5 }), 50000, now)
      ).toThrow();
      expect(() =>
        calculateVoucherDiscount(makeVoucher({ minimumSubtotal: 60000 }), 50000, now)
      ).toThrow();
    });
  });

  describe('allocateStoreDiscounts()', () => {
    it('membagi diskon proporsional multi-toko dengan sisa presisi di toko terakhir', () => {
      const stores = [
        { store_subtotal: 30000, discount_amount: 0 },
        { store_subtotal: 70000, discount_amount: 0 },
      ];

      allocateStoreDiscounts(stores, 15000, 100000);

      expect(stores[0]!.discount_amount).toBe(4500);
      expect(stores[1]!.discount_amount).toBe(10500);
      expect(stores[0]!.discount_amount + stores[1]!.discount_amount).toBe(15000);
    });
  });
});
