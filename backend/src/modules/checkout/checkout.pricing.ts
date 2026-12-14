import { DiscountType } from '@prisma/client';
import { Errors } from '../../lib/errors.js';

export function round100(val: number): number {
  return Math.round(val / 100) * 100;
}

export interface VoucherCandidate {
  code: string;
  description: string | null;
  discountType: DiscountType;
  discountValue: number;
  minimumSubtotal: number;
  maximumDiscount: number | null;
  usageLimit: number | null;
  usedCount: number;
  startsAt: Date;
  endsAt: Date;
  isActive: boolean;
}

export function calculateVoucherDiscount(
  voucher: VoucherCandidate | null,
  subtotalOverall: number,
  now: Date = new Date()
): number {
  if (!voucher || !voucher.isActive) {
    throw Errors.invalidVoucher('Kupon voucher tidak valid atau telah dinonaktifkan.');
  }

  if (now < voucher.startsAt || now > voucher.endsAt) {
    throw Errors.invalidVoucher('Masa berlaku kupon voucher telah berakhir.');
  }

  if (voucher.usageLimit !== null && voucher.usedCount >= voucher.usageLimit) {
    throw Errors.invalidVoucher('Kuota kupon voucher telah habis.');
  }

  if (subtotalOverall < voucher.minimumSubtotal) {
    throw Errors.invalidVoucher(
      `Subtotal belanja belum mencapai batas minimal kupon (Rp ${voucher.minimumSubtotal.toLocaleString('id-ID')}).`
    );
  }

  let totalDiscount = 0;
  if (voucher.discountType === DiscountType.PERCENTAGE) {
    const calculated = (subtotalOverall * voucher.discountValue) / 100;
    const capped =
      voucher.maximumDiscount !== null
        ? Math.min(calculated, voucher.maximumDiscount)
        : calculated;
    totalDiscount = round100(capped);
  } else {
    totalDiscount = round100(voucher.discountValue);
  }

  return Math.min(totalDiscount, subtotalOverall);
}

export interface StoreSubtotalEntry {
  store_subtotal: number;
  discount_amount: number;
}

export function allocateStoreDiscounts<T extends StoreSubtotalEntry>(
  stores: T[],
  totalDiscount: number,
  subtotalOverall: number
): void {
  if (totalDiscount <= 0 || subtotalOverall <= 0 || stores.length === 0) {
    return;
  }

  let allocatedDiscount = 0;
  for (let i = 0; i < stores.length; i++) {
    const store = stores[i]!;
    if (i === stores.length - 1) {
      store.discount_amount = totalDiscount - allocatedDiscount;
    } else {
      const ratio = store.store_subtotal / subtotalOverall;
      const share = round100(totalDiscount * ratio);
      store.discount_amount = share;
      allocatedDiscount += share;
    }
  }
}
