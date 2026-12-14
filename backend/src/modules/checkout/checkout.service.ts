import { DeliveryMethod, OrderStatus, PaymentMethod, PaymentStatus, Prisma, ProductStatus, StoreStatus } from '@prisma/client';
import { AppError, Errors } from '../../lib/errors.js';
import { allocateStoreDiscounts, calculateVoucherDiscount } from './checkout.pricing.js';
import { checkoutRepository } from './checkout.repository.js';

export type FulfillmentOption = 'PICKUP' | 'MERCHANT_DELIVERY';

export interface CheckoutPreviewInput {
  userId: string;
  items?: Array<{ product_variant_id: string; quantity: number }>;
  fulfillmentOptions: Record<string, FulfillmentOption>;
  voucherCode?: string;
}

export interface CheckoutExecuteInput extends CheckoutPreviewInput {
  handoverLocation: string;
  handoverLocations?: Record<string, string>;
  buyerNote?: string;
}

export interface CheckoutPreviewItem {
  variant_id: string;
  product_name: string;
  variant_label: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface CheckoutPreviewStoreGroup {
  store_id: string;
  store_name: string;
  pickup_location: string;
  fulfillment_option: FulfillmentOption;
  delivery_fee: number;
  items: CheckoutPreviewItem[];
  store_subtotal: number;
  discount_amount: number;
  grand_total: number;
}

export interface CheckoutVoucherSummary {
  code: string;
  description: string | null;
  discount_amount: number;
}

export class CheckoutService {
  private async generateUniqueCheckoutCode(tx: Prisma.TransactionClient): Promise<string> {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    for (let attempt = 0; attempt < 10; attempt++) {
      const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
      const candidate = `CHK-${dateStr}-${randomSuffix}`;
      const exists = await tx.checkout.findUnique({
        where: { checkoutCode: candidate },
      });
      if (!exists) {
        return candidate;
      }
    }
    return `CHK-${dateStr}-${Date.now().toString(36).toUpperCase()}`;
  }

  async previewCheckout(input: CheckoutPreviewInput) {
    let requestedItems: Array<{ variantId: string; quantity: number }> = [];

    if (input.items && input.items.length > 0) {
      requestedItems = input.items.map((i) => ({
        variantId: i.product_variant_id,
        quantity: i.quantity,
      }));
    } else {
      const cartItems = await checkoutRepository.findUserCartVariantLinks(input.userId);
      requestedItems = cartItems.map((c) => ({
        variantId: c.productVariantId,
        quantity: c.quantity,
      }));
    }

    if (requestedItems.length === 0) {
      throw Errors.badRequest('Keranjang belanja kosong.');
    }

    const variantIds = requestedItems.map((r) => r.variantId);
    const variants = await checkoutRepository.findVariantsWithStore(variantIds);

    const storeGroups = new Map<string, CheckoutPreviewStoreGroup>();
    let subtotalOverall = 0;

    for (const req of requestedItems) {
      const v = variants.find((item) => item.id === req.variantId);
      if (!v) {
        throw Errors.notFound(`Varian ID ${req.variantId} tidak ditemukan.`);
      }

      if (!v.isActive) {
        throw Errors.badRequest(
          `Varian "${v.label}" pada produk "${v.product.name}" sedang dinonaktifkan.`
        );
      }

      if (v.product.status !== ProductStatus.PUBLISHED) {
        throw Errors.badRequest(
          `Produk "${v.product.name}" sedang disembunyikan atau tidak aktif.`
        );
      }

      if (v.product.store.status !== StoreStatus.ACTIVE) {
        throw Errors.badRequest(
          `Toko "${v.product.store.name}" sedang nonaktif atau ditangguhkan.`
        );
      }

      if (v.stockQuantity < req.quantity) {
        throw Errors.insufficientStock(
          `Stok produk "${v.product.name} (${v.label})" tidak mencukupi (sisa ${v.stockQuantity}).`
        );
      }

      const s = v.product.store;
      let group = storeGroups.get(s.id);
      if (!group) {
        const fulfillment = input.fulfillmentOptions[s.id] || 'PICKUP';
        const deliveryFee = fulfillment === 'MERCHANT_DELIVERY' ? Number(s.deliveryFee) : 0;

        group = {
          store_id: s.id,
          store_name: s.name,
          pickup_location: s.pickupLocation,
          fulfillment_option: fulfillment,
          delivery_fee: deliveryFee,
          items: [],
          store_subtotal: 0,
          discount_amount: 0,
          grand_total: 0,
        };
        storeGroups.set(s.id, group);
      }

      const unitPrice = Number(v.price);
      const lineTotal = unitPrice * req.quantity;

      group.items.push({
        variant_id: v.id,
        product_name: v.product.name,
        variant_label: v.label,
        unit_price: unitPrice,
        quantity: req.quantity,
        line_total: lineTotal,
      });

      group.store_subtotal += lineTotal;
      subtotalOverall += lineTotal;
    }

    let voucherData: CheckoutVoucherSummary | null = null;
    let totalDiscount = 0;

    if (input.voucherCode) {
      const voucher = await checkoutRepository.findVoucherByCode(input.voucherCode);
      totalDiscount = calculateVoucherDiscount(
        voucher
          ? {
              code: voucher.code,
              description: voucher.description,
              discountType: voucher.discountType,
              discountValue: Number(voucher.discountValue),
              minimumSubtotal: Number(voucher.minimumSubtotal),
              maximumDiscount: voucher.maximumDiscount !== null ? Number(voucher.maximumDiscount) : null,
              usageLimit: voucher.usageLimit,
              usedCount: voucher.usedCount,
              startsAt: voucher.startsAt,
              endsAt: voucher.endsAt,
              isActive: voucher.isActive,
            }
          : null,
        subtotalOverall
      );

      voucherData = {
        code: voucher!.code,
        description: voucher!.description,
        discount_amount: totalDiscount,
      };
    }

    const storeList = Array.from(storeGroups.values());
    allocateStoreDiscounts(storeList, totalDiscount, subtotalOverall);

    let totalDeliveryFee = 0;
    for (const store of storeList) {
      totalDeliveryFee += store.delivery_fee;
      store.grand_total = Math.max(
        0,
        store.store_subtotal - store.discount_amount + store.delivery_fee
      );
    }

    const overallGrandTotal = Math.max(0, subtotalOverall - totalDiscount + totalDeliveryFee);

    return {
      stores: storeList,
      subtotal: subtotalOverall,
      delivery_fee_total: totalDeliveryFee,
      discount_total: totalDiscount,
      grand_total: overallGrandTotal,
      voucher: voucherData,
    };
  }

  async executeCheckout(input: CheckoutExecuteInput) {
    const user = await checkoutRepository.findBuyerWithProfile(input.userId);
    if (!user) {
      throw Errors.notFound('Pengguna tidak ditemukan.');
    }

    const buyerName = user.profile?.fullName || user.name || 'Civitas UNIDA';
    const buyerPhone = user.profile?.phone || '-';
    const buyerLocation = user.profile?.defaultLocation || null;

    const preview = await this.previewCheckout({
      userId: input.userId,
      items: input.items,
      fulfillmentOptions: input.fulfillmentOptions,
      voucherCode: input.voucherCode,
    });

    return await checkoutRepository.runTransaction(async (tx) => {
      for (const store of preview.stores) {
        for (const item of store.items) {
          const updateRes = await tx.productVariant.updateMany({
            where: {
              id: item.variant_id,
              stockQuantity: { gte: item.quantity },
            },
            data: {
              stockQuantity: {
                decrement: item.quantity,
              },
            },
          });

          if (updateRes.count === 0) {
            throw Errors.insufficientStock(
              `Stok varian "${item.variant_label}" tidak mencukupi saat proses checkout.`
            );
          }
        }
      }

      const checkoutCode = await this.generateUniqueCheckoutCode(tx);

      const checkout = await tx.checkout.create({
        data: {
          buyerId: input.userId,
          checkoutCode,
          subtotal: new Prisma.Decimal(preview.subtotal),
          discountTotal: new Prisma.Decimal(preview.discount_total),
          grandTotal: new Prisma.Decimal(preview.grand_total),
        },
      });

      if (input.voucherCode && preview.voucher) {
        const voucher = await tx.voucher.findUnique({
          where: { code: input.voucherCode.trim().toUpperCase() },
        });

        if (voucher) {
          const voucherUpdate = await tx.voucher.updateMany({
            where: {
              id: voucher.id,
              isActive: true,
              ...(voucher.usageLimit !== null ? { usedCount: { lt: voucher.usageLimit } } : {}),
            },
            data: { usedCount: { increment: 1 } },
          });

          if (voucherUpdate.count === 0) {
            throw new AppError(
              400,
              'VOUCHER_LIMIT_EXCEEDED',
              'Batas penggunaan kupon voucher telah habis.'
            );
          }

          await tx.voucherRedemption.create({
            data: {
              voucherId: voucher.id,
              checkoutId: checkout.id,
              userId: input.userId,
              discountAmount: new Prisma.Decimal(preview.discount_total),
            },
          });
        }
      }

      const createdOrders = [];

      for (const storeGroup of preview.stores) {
        const deliveryMethod =
          storeGroup.fulfillment_option === 'MERCHANT_DELIVERY'
            ? DeliveryMethod.MERCHANT_DELIVERY
            : DeliveryMethod.PICKUP;

        const handoverLoc =
          (input.handoverLocations && input.handoverLocations[storeGroup.store_id]) ||
          (deliveryMethod === DeliveryMethod.PICKUP
            ? storeGroup.pickup_location
            : input.handoverLocation || 'Area Kampus UNIDA Gontor');

        const order = await tx.order.create({
          data: {
            checkoutId: checkout.id,
            storeId: storeGroup.store_id,
            buyerId: input.userId,
            status: OrderStatus.PENDING_MERCHANT_CONFIRMATION,
            paymentMethod: PaymentMethod.COD,
            paymentStatus: PaymentStatus.UNPAID,
            deliveryMethod,
            deliveryFee: new Prisma.Decimal(storeGroup.delivery_fee),
            subtotal: new Prisma.Decimal(storeGroup.store_subtotal),
            discountAmount: new Prisma.Decimal(storeGroup.discount_amount),
            grandTotal: new Prisma.Decimal(storeGroup.grand_total),
            buyerNameSnapshot: buyerName,
            buyerPhoneSnapshot: buyerPhone,
            buyerLocationSnapshot: buyerLocation,
            handoverLocationSnapshot: handoverLoc,
            buyerNote: input.buyerNote || null,
          },
        });

        for (const it of storeGroup.items) {
          const variant = await tx.productVariant.findUnique({
            where: { id: it.variant_id },
            include: { product: true },
          });

          await tx.orderItem.create({
            data: {
              orderId: order.id,
              productId: variant?.productId || null,
              productVariantId: it.variant_id,
              productNameSnapshot: it.product_name,
              variantLabelSnapshot: it.variant_label,
              unitPriceSnapshot: new Prisma.Decimal(it.unit_price),
              quantity: it.quantity,
              lineTotal: new Prisma.Decimal(it.line_total),
            },
          });
        }

        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: OrderStatus.CREATED,
            toStatus: OrderStatus.PENDING_MERCHANT_CONFIRMATION,
            changedBy: input.userId,
            note: 'Pesanan dibuat oleh pembeli melalui checkout multi-toko COD',
          },
        });

        createdOrders.push(order);
      }

      await tx.cartItem.deleteMany({
        where: { userId: input.userId },
      });

      return {
        checkout_id: checkout.id,
        checkout_code: checkout.checkoutCode,
        grand_total: Number(checkout.grandTotal),
        orders: createdOrders.map((o) => ({
          order_id: o.id,
          store_id: o.storeId,
          grand_total: Number(o.grandTotal),
          status: o.status,
        })),
      };
    });
  }

  async getCheckoutDetail(checkoutId: string, currentUserId: string, isAdmin = false) {
    const checkout = await checkoutRepository.findCheckoutDetail(checkoutId);
    if (!checkout) {
      throw Errors.notFound('Checkout tidak ditemukan.');
    }

    if (!isAdmin && checkout.buyerId !== currentUserId) {
      throw Errors.forbidden('Akses ditolak: Checkout bukan milik Anda.');
    }

    return {
      id: checkout.id,
      checkout_code: checkout.checkoutCode,
      subtotal: Number(checkout.subtotal),
      discount_total: Number(checkout.discountTotal),
      grand_total: Number(checkout.grandTotal),
      created_at: checkout.createdAt.toISOString(),
      voucher: checkout.redemption?.voucher
        ? {
            code: checkout.redemption.voucher.code,
            discount_amount: Number(checkout.redemption.discountAmount),
          }
        : null,
      orders: checkout.orders.map((o) => ({
        id: o.id,
        store: {
          id: o.store.id,
          name: o.store.name,
          slug: o.store.slug,
          pickup_location: o.store.pickupLocation,
        },
        status: o.status,
        payment_method: o.paymentMethod,
        payment_status: o.paymentStatus,
        delivery_method: o.deliveryMethod,
        delivery_fee: Number(o.deliveryFee),
        subtotal: Number(o.subtotal),
        discount_amount: Number(o.discountAmount),
        grand_total: Number(o.grandTotal),
        handover_location: o.handoverLocationSnapshot,
        buyer_note: o.buyerNote,
        items: o.items.map((i) => ({
          id: i.id,
          product_name: i.productNameSnapshot,
          variant_label: i.variantLabelSnapshot,
          unit_price: Number(i.unitPriceSnapshot),
          quantity: i.quantity,
          line_total: Number(i.lineTotal),
        })),
        status_history: o.statusHistory.map((h) => ({
          from_status: h.fromStatus,
          to_status: h.toStatus,
          note: h.note,
          created_at: h.createdAt.toISOString(),
        })),
      })),
    };
  }
}

export const checkoutService = new CheckoutService();
