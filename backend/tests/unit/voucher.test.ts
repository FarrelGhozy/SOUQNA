import { describe, expect, it } from 'bun:test';
import { round100 } from '../../src/modules/order/cart-checkout.service.js';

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

  describe('Kalkulasi Diskon Voucher Persentase & Fixed', () => {
    it('menghitung diskon persentase dan membulatkan ke kelipatan 100', () => {
      const subtotal = 75350;
      const discountPercentage = 10; // 10% dari 75350 = 7535 -> dibulatkan jadi 7500
      const rawDiscount = (subtotal * discountPercentage) / 100;
      const finalDiscount = round100(rawDiscount);

      expect(finalDiscount).toBe(7500);
      expect(finalDiscount % 100).toBe(0);
    });

    it('menerapkan batasan maximum discount jika diskon melebihi pagu', () => {
      const subtotal = 500000;
      const discountPercentage = 20; // 20% dari 500k = 100k
      const maxDiscount = 25000;

      const rawDiscount = (subtotal * discountPercentage) / 100;
      const capped = Math.min(rawDiscount, maxDiscount);
      const finalDiscount = round100(capped);

      expect(finalDiscount).toBe(25000);
    });

    it('menghitung diskon fixed amount secara tepat', () => {
      const subtotal = 100000;
      const fixedDiscount = 15000;
      const finalDiscount = Math.min(round100(fixedDiscount), subtotal);

      expect(finalDiscount).toBe(15000);
    });

    it('memastikan diskon tidak pernah melebihi subtotal belanja (non-negative grand total)', () => {
      const subtotal = 10000;
      const fixedDiscount = 25000;
      const finalDiscount = Math.min(round100(fixedDiscount), subtotal);

      expect(finalDiscount).toBe(10000);
      expect(subtotal - finalDiscount).toBe(0);
    });

    it('membagi diskon proporsional multi-toko dengan sisa presisi di toko terakhir', () => {
      // Toko A: 30.000 (30%), Toko B: 70.000 (70%), Total: 100.000
      // Total diskon: 15.000
      const stores = [
        { store_subtotal: 30000, discount_amount: 0 },
        { store_subtotal: 70000, discount_amount: 0 },
      ];
      const subtotalOverall = 100000;
      const totalDiscount = 15000;

      let allocated = 0;
      for (let i = 0; i < stores.length; i++) {
        if (i === stores.length - 1) {
          stores[i]!.discount_amount = totalDiscount - allocated;
        } else {
          const ratio = stores[i]!.store_subtotal / subtotalOverall;
          const share = round100(totalDiscount * ratio);
          stores[i]!.discount_amount = share;
          allocated += share;
        }
      }

      expect(stores[0]!.discount_amount).toBe(4500); // 30% x 15000 = 4500
      expect(stores[1]!.discount_amount).toBe(10500); // Sisa: 15000 - 4500 = 10500
      expect(stores[0]!.discount_amount + stores[1]!.discount_amount).toBe(totalDiscount);
    });
  });
});
