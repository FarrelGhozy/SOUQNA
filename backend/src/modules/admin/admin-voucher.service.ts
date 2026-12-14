import { type DiscountType, Prisma } from '@prisma/client';
import { Errors } from '../../lib/errors.js';
import { adminRepository } from './admin.repository.js';

export interface CreateVoucherInput {
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minimumSubtotal?: number;
  maximumDiscount?: number;
  startsAt: string;
  endsAt: string;
  usageLimit?: number;
}

export interface UpdateVoucherInput {
  isActive?: boolean;
  usageLimit?: number;
  description?: string;
}

export class AdminVoucherService {
  async getVouchers() {
    const vouchers = await adminRepository.findVouchers();

    return vouchers.map((v) => ({
      id: v.id,
      code: v.code,
      description: v.description,
      discount_type: v.discountType,
      discount_value: Number(v.discountValue),
      minimum_subtotal: Number(v.minimumSubtotal),
      maximum_discount: v.maximumDiscount ? Number(v.maximumDiscount) : null,
      starts_at: v.startsAt.toISOString(),
      ends_at: v.endsAt.toISOString(),
      usage_limit: v.usageLimit,
      used_count: v.usedCount,
      is_active: v.isActive,
    }));
  }

  async createVoucher(adminUserId: string, input: CreateVoucherInput) {
    const code = input.code.trim().toUpperCase();
    const existing = await adminRepository.findVoucherByCode(code);
    if (existing) {
      throw Errors.badRequest(`Kode voucher ${code} sudah ada.`);
    }

    const voucher = await adminRepository.runTransaction(async (tx) => {
      const v = await tx.voucher.create({
        data: {
          code,
          description: input.description.trim(),
          discountType: input.discountType,
          discountValue: new Prisma.Decimal(input.discountValue),
          minimumSubtotal: new Prisma.Decimal(input.minimumSubtotal || 0),
          maximumDiscount: input.maximumDiscount
            ? new Prisma.Decimal(input.maximumDiscount)
            : null,
          startsAt: new Date(input.startsAt),
          endsAt: new Date(input.endsAt),
          usageLimit: input.usageLimit || null,
          createdBy: adminUserId,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'create_voucher',
          targetType: 'voucher',
          targetId: v.id,
          metadata: JSON.stringify({ code: v.code }),
        },
      });

      return v;
    });

    return {
      id: voucher.id,
      code: voucher.code,
      discount_value: Number(voucher.discountValue),
    };
  }

  async updateVoucher(adminUserId: string, voucherId: string, input: UpdateVoucherInput) {
    const updateData: Prisma.VoucherUpdateInput = {};
    if (input.isActive !== undefined) updateData.isActive = input.isActive;
    if (input.usageLimit !== undefined) updateData.usageLimit = input.usageLimit;
    if (input.description !== undefined) updateData.description = input.description.trim();

    const voucher = await adminRepository.runTransaction(async (tx) => {
      const v = await tx.voucher.update({
        where: { id: voucherId },
        data: updateData,
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'update_voucher',
          targetType: 'voucher',
          targetId: v.id,
          metadata: JSON.stringify(updateData),
        },
      });

      return v;
    });

    return { id: voucher.id, is_active: voucher.isActive };
  }
}

export const adminVoucherService = new AdminVoucherService();
