import { DeliveryMethod, OrderStatus, PaymentMethod, PaymentStatus, Prisma, ProductStatus, StoreStatus } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { AppError } from '../../utils/response.js';

export function round100(val: number): number {
  return Math.round(val / 100) * 100;
}

export interface CheckoutPreviewInput {
  userId: string;
  items?: Array<{ product_variant_id: string; quantity: number }>;
  fulfillmentOptions: Record<string, 'PICKUP' | 'MERCHANT_DELIVERY'>;
  voucherCode?: string;
}

export interface CheckoutExecuteInput {
  userId: string;
  items?: Array<{ product_variant_id: string; quantity: number }>;
  fulfillmentOptions: Record<string, 'PICKUP' | 'MERCHANT_DELIVERY'>;
  handoverLocation: string;
  handoverLocations?: Record<string, string>;
  buyerNote?: string;
  voucherCode?: string;
}

export class CartCheckoutService {
  async getCart(userId: string) {
    const cartItems = await prisma.cartItem.findMany({
      where: { userId },
      include: {
        variant: {
          include: {
            product: {
              include: {
                store: true,
                images: {
                  orderBy: { sortOrder: 'asc' },
                  take: 1,
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const storeMap = new Map<string, any>();

    for (const item of cartItems) {
      const v = item.variant;
      const p = v.product;
      const s = p.store;

      if (!storeMap.has(s.id)) {
        storeMap.set(s.id, {
          store: {
            id: s.id,
            name: s.name,
            slug: s.slug,
            pickup_location: s.pickupLocation,
            delivery_available: s.deliveryAvailable,
            delivery_fee: Number(s.deliveryFee),
          },
          items: [],
          subtotal: 0,
        });
      }

      const storeGroup = storeMap.get(s.id)!;
      const unitPrice = Number(v.price);
      const lineTotal = unitPrice * item.quantity;
      const isOutOfStock = v.stockQuantity < item.quantity;

      storeGroup.items.push({
        id: item.id,
        variant_id: v.id,
        product_id: p.id,
        product_name: p.name,
        variant_label: v.label,
        price: unitPrice,
        quantity: item.quantity,
        stock_quantity: v.stockQuantity,
        is_out_of_stock: isOutOfStock,
        line_total: lineTotal,
        image_url: p.images[0]?.imageUrl || null,
      });

      storeGroup.subtotal += lineTotal;
    }

    const stores = Array.from(storeMap.values());
    const grandSubtotal = stores.reduce((acc, curr) => acc + curr.subtotal, 0);

    return {
      stores,
      total_items: cartItems.reduce((acc, curr) => acc + curr.quantity, 0),
      grand_subtotal: grandSubtotal,
    };
  }

  async addItem(userId: string, variantId: string, quantity: number) {
    if (quantity <= 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Jumlah barang harus lebih dari 0.');
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { include: { store: true } } },
    });

    if (!variant || !variant.isActive || variant.product.status !== 'PUBLISHED') {
      throw new AppError(404, 'NOT_FOUND', 'Varian produk tidak tersedia.');
    }

    if (variant.product.store.status !== 'ACTIVE') {
      throw new AppError(400, 'BAD_REQUEST', 'Gerai toko sedang tidak aktif menerima pesanan.');
    }

    const existing = await prisma.cartItem.findUnique({
      where: {
        userId_productVariantId: {
          userId,
          productVariantId: variantId,
        },
      },
    });

    const newQty = (existing?.quantity || 0) + quantity;
    if (newQty > variant.stockQuantity) {
      throw new AppError(
        400,
        'INSUFFICIENT_STOCK',
        `Stok fisik tidak mencukupi (Tersisa: ${variant.stockQuantity}).`
      );
    }

    const item = await prisma.cartItem.upsert({
      where: {
        userId_productVariantId: {
          userId,
          productVariantId: variantId,
        },
      },
      create: {
        userId,
        productVariantId: variantId,
        quantity,
      },
      update: {
        quantity: newQty,
      },
    });

    return item;
  }

  async updateItemQuantity(userId: string, cartItemId: string, quantity: number) {
    const item = await prisma.cartItem.findUnique({
      where: { id: cartItemId },
      include: { variant: true },
    });

    if (!item || item.userId !== userId) {
      throw new AppError(404, 'NOT_FOUND', 'Item keranjang tidak ditemukan.');
    }

    if (quantity <= 0) {
      await prisma.cartItem.delete({ where: { id: cartItemId } });
      return { deleted: true };
    }

    if (quantity > item.variant.stockQuantity) {
      throw new AppError(
        400,
        'INSUFFICIENT_STOCK',
        `Stok fisik tidak mencukupi (Tersisa: ${item.variant.stockQuantity}).`
      );
    }

    const updated = await prisma.cartItem.update({
      where: { id: cartItemId },
      data: { quantity },
    });

    return updated;
  }

  async removeItem(userId: string, cartItemId: string) {
    const item = await prisma.cartItem.findUnique({
      where: { id: cartItemId },
    });

    if (!item || item.userId !== userId) {
      throw new AppError(404, 'NOT_FOUND', 'Item keranjang tidak ditemukan.');
    }

    await prisma.cartItem.delete({ where: { id: cartItemId } });
    return { success: true };
  }

  async previewCheckout(input: CheckoutPreviewInput) {
    // 1. Gather items: either from payload or from DB cart
    let requestedItems: Array<{ variantId: string; quantity: number }> = [];

    if (input.items && input.items.length > 0) {
      requestedItems = input.items.map((i) => ({
        variantId: i.product_variant_id,
        quantity: i.quantity,
      }));
    } else {
      const cartItems = await prisma.cartItem.findMany({
        where: { userId: input.userId },
      });
      requestedItems = cartItems.map((c) => ({
        variantId: c.productVariantId,
        quantity: c.quantity,
      }));
    }

    if (requestedItems.length === 0) {
      throw new AppError(400, 'BAD_REQUEST', 'Keranjang belanja kosong.');
    }

    // 2. Fetch variants and stores
    const variantIds = requestedItems.map((r) => r.variantId);
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds }, isActive: true },
      include: {
        product: {
          include: {
            store: true,
          },
        },
      },
    });

    const storeGroups = new Map<string, any>();
    let subtotalOverall = 0;

    for (const req of requestedItems) {
      const v = variants.find((item) => item.id === req.variantId);
      if (!v) {
        throw new AppError(404, 'NOT_FOUND', `Varian ID ${req.variantId} tidak ditemukan.`);
      }

      if (!v.isActive) {
        throw new AppError(400, 'BAD_REQUEST', `Varian "${v.label}" pada produk "${v.product.name}" sedang dinonaktifkan.`);
      }

      if (v.product.status !== ProductStatus.PUBLISHED) {
        throw new AppError(400, 'BAD_REQUEST', `Produk "${v.product.name}" sedang disembunyikan atau tidak aktif.`);
      }

      if (v.product.store.status !== StoreStatus.ACTIVE) {
        throw new AppError(400, 'BAD_REQUEST', `Toko "${v.product.store.name}" sedang nonaktif atau ditangguhkan.`);
      }

      if (v.stockQuantity < req.quantity) {
        throw new AppError(
          400,
          'INSUFFICIENT_STOCK',
          `Stok produk "${v.product.name} (${v.label})" tidak mencukupi (sisa ${v.stockQuantity}).`
        );
      }

      const s = v.product.store;
      if (!storeGroups.has(s.id)) {
        const fulfillment = input.fulfillmentOptions[s.id] || 'PICKUP';
        const deliveryFee = fulfillment === 'MERCHANT_DELIVERY' ? Number(s.deliveryFee) : 0;

        storeGroups.set(s.id, {
          store_id: s.id,
          store_name: s.name,
          pickup_location: s.pickupLocation,
          fulfillment_option: fulfillment,
          delivery_fee: deliveryFee,
          items: [],
          store_subtotal: 0,
          discount_amount: 0,
          grand_total: 0,
        });
      }

      const group = storeGroups.get(s.id)!;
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

    // 3. Voucher calculation
    let voucherData: any = null;
    let totalDiscount = 0;

    if (input.voucherCode) {
      const codeUpper = input.voucherCode.trim().toUpperCase();
      const voucher = await prisma.voucher.findUnique({
        where: { code: codeUpper },
      });

      if (!voucher || !voucher.isActive) {
        throw new AppError(400, 'INVALID_VOUCHER', 'Kupon voucher tidak valid atau telah dinonaktifkan.');
      }

      const now = new Date();
      if (now < voucher.startsAt || now > voucher.endsAt) {
        throw new AppError(400, 'INVALID_VOUCHER', 'Masa berlaku kupon voucher telah berakhir.');
      }

      if (voucher.usageLimit !== null && voucher.usedCount >= voucher.usageLimit) {
        throw new AppError(400, 'INVALID_VOUCHER', 'Kuota kupon voucher telah habis.');
      }

      if (subtotalOverall < Number(voucher.minimumSubtotal)) {
        throw new AppError(
          400,
          'INVALID_VOUCHER',
          `Subtotal belanja belum mencapai batas minimal kupon (Rp ${Number(
            voucher.minimumSubtotal
          ).toLocaleString('id-ID')}).`
        );
      }

      if (voucher.discountType === 'PERCENTAGE') {
        const calculated = (subtotalOverall * Number(voucher.discountValue)) / 100;
        const capped =
          voucher.maximumDiscount !== null
            ? Math.min(calculated, Number(voucher.maximumDiscount))
            : calculated;
        totalDiscount = round100(capped);
      } else {
        totalDiscount = round100(Number(voucher.discountValue));
      }

      totalDiscount = Math.min(totalDiscount, subtotalOverall);

      voucherData = {
        code: voucher.code,
        description: voucher.description,
        discount_amount: totalDiscount,
      };
    }

    // 4. Allocate discount per store proportionally with round100
    const storeList = Array.from(storeGroups.values());
    let allocatedDiscount = 0;

    if (totalDiscount > 0 && subtotalOverall > 0) {
      for (let i = 0; i < storeList.length; i++) {
        const store = storeList[i]!;
        if (i === storeList.length - 1) {
          // Last store gets remainder to ensure exact sum
          store.discount_amount = totalDiscount - allocatedDiscount;
        } else {
          const ratio = store.store_subtotal / subtotalOverall;
          const share = round100(totalDiscount * ratio);
          store.discount_amount = share;
          allocatedDiscount += share;
        }
      }
    }

    // 5. Final grand total
    let totalDeliveryFee = 0;
    for (const store of storeList) {
      totalDeliveryFee += store.delivery_fee;
      store.grand_total = Math.max(0, store.store_subtotal - store.discount_amount + store.delivery_fee);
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
    // User profile snapshot check
    const user = await prisma.user.findUnique({
      where: { id: input.userId },
      include: { profile: true },
    });

    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const buyerName = user.profile?.fullName || 'Civitas UNIDA';
    const buyerPhone = user.profile?.phone || '-';
    const buyerLocation = user.profile?.defaultLocation || null;

    // Run preview calculation logic to get validated financial figures
    const preview = await this.previewCheckout({
      userId: input.userId,
      items: input.items,
      fulfillmentOptions: input.fulfillmentOptions,
      voucherCode: input.voucherCode,
    });

    // Run within interactive Prisma transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Re-verify & Lock stock atomically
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
            throw new AppError(
              400,
              'INSUFFICIENT_STOCK',
              `Stok varian "${item.variant_label}" tidak mencukupi saat proses checkout.`
            );
          }
        }
      }

      // 2. Generate unique checkout code: CHK-YYYYMMDD-XXXX
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      let checkoutCode = '';
      for (let attempt = 0; attempt < 10; attempt++) {
        const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
        const candidate = `CHK-${dateStr}-${randomSuffix}`;
        const exists = await tx.checkout.findUnique({
          where: { checkoutCode: candidate },
        });
        if (!exists) {
          checkoutCode = candidate;
          break;
        }
      }
      if (!checkoutCode) {
        checkoutCode = `CHK-${dateStr}-${Date.now().toString(36).toUpperCase()}`;
      }

      // 3. Create Checkout record
      const checkout = await tx.checkout.create({
        data: {
          buyerId: input.userId,
          checkoutCode,
          subtotal: new Prisma.Decimal(preview.subtotal),
          discountTotal: new Prisma.Decimal(preview.discount_total),
          grandTotal: new Prisma.Decimal(preview.grand_total),
        },
      });

      // 4. Handle Voucher Redemption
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
            throw new AppError(400, 'VOUCHER_LIMIT_EXCEEDED', 'Batas penggunaan kupon voucher telah habis.');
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

      // 5. Create Orders (1 order per store)
      const createdOrders = [];

      for (const storeGroup of preview.stores) {
        const deliveryMethod =
          storeGroup.fulfillment_option === 'MERCHANT_DELIVERY'
            ? DeliveryMethod.MERCHANT_DELIVERY
            : DeliveryMethod.PICKUP;

        const handoverLoc = (input.handoverLocations && input.handoverLocations[storeGroup.store_id])
          || (deliveryMethod === DeliveryMethod.PICKUP ? storeGroup.pickup_location : (input.handoverLocation || 'Area Kampus UNIDA Gontor'));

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

        // 6. Create OrderItems with snapshot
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

        // 7. Initial Status History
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

      // 8. Clear Cart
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

    return result;
  }

  async getCheckoutDetail(checkoutId: string, currentUserId: string, isAdmin = false) {
    const checkout = await prisma.checkout.findUnique({
      where: { id: checkoutId },
      include: {
        buyer: {
          select: {
            id: true,
            email: true,
            profile: true,
          },
        },
        orders: {
          include: {
            store: true,
            items: true,
            statusHistory: {
              orderBy: { createdAt: 'asc' },
            },
          },
        },
        redemption: {
          include: {
            voucher: true,
          },
        },
      },
    });

    if (!checkout) {
      throw new AppError(404, 'NOT_FOUND', 'Checkout tidak ditemukan.');
    }

    if (!isAdmin && checkout.buyerId !== currentUserId) {
      throw new AppError(403, 'FORBIDDEN', 'Akses ditolak: Checkout bukan milik Anda.');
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

export const cartCheckoutService = new CartCheckoutService();
