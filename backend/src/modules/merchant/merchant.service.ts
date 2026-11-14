import { DeliveryMethod, OrderStatus, PaymentStatus, Prisma, ProductStatus } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { AppError } from '../../utils/response.js';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export class MerchantService {
  async getStore(userId: string) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
      include: {
        _count: {
          select: {
            products: true,
            orders: true,
          },
        },
      },
    });

    if (!store) {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko belum didaftarkan.');
    }

    return {
      id: store.id,
      name: store.name,
      slug: store.slug,
      description: store.description,
      logo_url: store.logoUrl,
      pickup_location: store.pickupLocation,
      delivery_available: store.deliveryAvailable,
      delivery_fee: Number(store.deliveryFee),
      status: store.status,
      total_products: store._count.products,
      total_orders: store._count.orders,
    };
  }

  async createStore(
    userId: string,
    input: {
      name: string;
      description: string;
      pickupLocation: string;
      deliveryAvailable?: boolean;
      deliveryFee?: number;
      logoUrl?: string;
    }
  ) {
    const existing = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    if (existing) {
      throw new AppError(400, 'BAD_REQUEST', 'Satu akun pengguna hanya dapat memiliki 1 gerai toko.');
    }

    let baseSlug = slugify(input.name);
    if (!baseSlug) baseSlug = 'toko-' + Math.random().toString(36).substring(2, 6);

    let slug = baseSlug;
    let counter = 1;
    while (await prisma.store.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    const store = await prisma.store.create({
      data: {
        ownerId: userId,
        name: input.name.trim(),
        slug,
        description: input.description.trim(),
        pickupLocation: input.pickupLocation.trim(),
        deliveryAvailable: input.deliveryAvailable ?? true,
        deliveryFee: new Prisma.Decimal((input.deliveryAvailable ?? true) ? (input.deliveryFee || 0) : 0),
        logoUrl: input.logoUrl?.trim() || null,
      },
    });

    return {
      id: store.id,
      name: store.name,
      slug: store.slug,
      description: store.description,
      logo_url: store.logoUrl,
      pickup_location: store.pickupLocation,
      delivery_available: store.deliveryAvailable,
      delivery_fee: Number(store.deliveryFee),
      status: store.status,
    };
  }

  async updateStore(
    userId: string,
    input: {
      name?: string;
      description?: string;
      pickupLocation?: string;
      deliveryAvailable?: boolean;
      deliveryFee?: number;
      logoUrl?: string;
    }
  ) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    if (!store) {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko tidak ditemukan.');
    }

    const updateData: any = {};
    if (input.name !== undefined) updateData.name = input.name.trim();
    if (input.description !== undefined) updateData.description = input.description.trim();
    if (input.pickupLocation !== undefined) updateData.pickupLocation = input.pickupLocation.trim();
    if (input.deliveryAvailable !== undefined) {
      updateData.deliveryAvailable = input.deliveryAvailable;
      if (!input.deliveryAvailable) {
        updateData.deliveryFee = new Prisma.Decimal(0);
      }
    }
    if (input.deliveryFee !== undefined) {
      const isDeliv = input.deliveryAvailable !== undefined ? input.deliveryAvailable : store.deliveryAvailable;
      updateData.deliveryFee = new Prisma.Decimal(isDeliv ? input.deliveryFee : 0);
    }
    if (input.logoUrl !== undefined) updateData.logoUrl = input.logoUrl?.trim() || null;

    const updated = await prisma.store.update({
      where: { id: store.id },
      data: updateData,
    });

    return {
      id: updated.id,
      name: updated.name,
      slug: updated.slug,
      description: updated.description,
      logo_url: updated.logoUrl,
      pickup_location: updated.pickupLocation,
      delivery_available: updated.deliveryAvailable,
      delivery_fee: Number(updated.deliveryFee),
      status: updated.status,
    };
  }

  async getProducts(userId: string) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    if (!store) {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko tidak ditemukan.');
    }

    const products = await prisma.product.findMany({
      where: { storeId: store.id },
      include: {
        category: true,
        variants: {
          orderBy: { price: 'asc' },
        },
        images: {
          orderBy: { sortOrder: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      status: p.status,
      category: {
        id: p.category.id,
        name: p.category.name,
      },
      images: p.images.map((img) => ({
        id: img.id,
        image_url: img.imageUrl,
        sort_order: img.sortOrder,
      })),
      variants: p.variants.map((v) => ({
        id: v.id,
        label: v.label,
        sku: v.sku,
        price: Number(v.price),
        stock_quantity: v.stockQuantity,
        is_active: v.isActive,
      })),
    }));
  }

  async createProduct(
    userId: string,
    input: {
      categoryId: string;
      name: string;
      description: string;
      status?: ProductStatus;
      variants: Array<{
        label: string;
        price: number;
        stockQuantity: number;
        sku?: string;
      }>;
      images?: Array<{
        imageUrl: string;
        sortOrder?: number;
      }>;
    }
  ) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    if (!store) {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko tidak ditemukan.');
    }

    let baseSlug = slugify(input.name);
    if (!baseSlug) baseSlug = 'produk-' + Math.random().toString(36).substring(2, 6);

    let slug = baseSlug;
    let counter = 1;
    while (await prisma.product.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    const product = await prisma.$transaction(async (tx) => {
      const prod = await tx.product.create({
        data: {
          storeId: store.id,
          categoryId: input.categoryId,
          name: input.name.trim(),
          slug,
          description: input.description.trim(),
          status: input.status || ProductStatus.DRAFT,
        },
      });

      // Variants
      if (input.variants && input.variants.length > 0) {
        for (const v of input.variants) {
          await tx.productVariant.create({
            data: {
              productId: prod.id,
              label: v.label.trim(),
              price: new Prisma.Decimal(v.price),
              stockQuantity: v.stockQuantity,
              sku: v.sku?.trim() || null,
            },
          });
        }
      }

      // Images
      if (input.images && input.images.length > 0) {
        for (let i = 0; i < input.images.length; i++) {
          const img = input.images[i]!;
          await tx.productImage.create({
            data: {
              productId: prod.id,
              imageUrl: img.imageUrl.trim(),
              sortOrder: img.sortOrder ?? i,
            },
          });
        }
      }

      return prod;
    });

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      status: product.status,
    };
  }

  async updateProduct(
    userId: string,
    productId: string,
    input: {
      categoryId?: string;
      name?: string;
      description?: string;
      status?: ProductStatus;
    }
  ) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    if (!store) {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko tidak ditemukan.');
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product || product.storeId !== store.id) {
      throw new AppError(404, 'NOT_FOUND', 'Produk tidak ditemukan di gerai toko Anda.');
    }

    const updateData: any = {};
    if (input.categoryId !== undefined) updateData.categoryId = input.categoryId;
    if (input.name !== undefined) updateData.name = input.name.trim();
    if (input.description !== undefined) updateData.description = input.description.trim();
    if (input.status !== undefined) updateData.status = input.status;

    const updated = await prisma.product.update({
      where: { id: productId },
      data: updateData,
    });

    return {
      id: updated.id,
      name: updated.name,
      status: updated.status,
    };
  }

  async deleteProduct(userId: string, productId: string) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    if (!store) {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko tidak ditemukan.');
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        orderItems: { take: 1 },
      },
    });

    if (!product || product.storeId !== store.id) {
      throw new AppError(404, 'NOT_FOUND', 'Produk tidak ditemukan di gerai toko Anda.');
    }

    // Jika sudah ada transaksi pesanan sebelumnya, ubah status ke HIDDEN (soft delete pembukuan)
    if (product.orderItems.length > 0) {
      await prisma.product.update({
        where: { id: productId },
        data: { status: ProductStatus.HIDDEN },
      });
      return { success: true, message: 'Produk disembunyikan karena memiliki riwayat transaksi.' };
    }

    // Jika belum pernah ada transaksi, hapus permanen
    await prisma.product.delete({
      where: { id: productId },
    });

    return { success: true, message: 'Produk berhasil dihapus.' };
  }

  async addVariant(
    userId: string,
    productId: string,
    input: {
      label: string;
      price: number;
      stockQuantity: number;
      sku?: string;
    }
  ) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    if (!store) {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko tidak ditemukan.');
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product || product.storeId !== store.id) {
      throw new AppError(404, 'NOT_FOUND', 'Produk tidak ditemukan di gerai Anda.');
    }

    const variant = await prisma.productVariant.create({
      data: {
        productId,
        label: input.label.trim(),
        price: new Prisma.Decimal(input.price),
        stockQuantity: input.stockQuantity,
        sku: input.sku?.trim() || null,
      },
    });

    return {
      id: variant.id,
      label: variant.label,
      price: Number(variant.price),
      stock_quantity: variant.stockQuantity,
    };
  }

  async updateVariant(
    userId: string,
    variantId: string,
    input: {
      label?: string;
      price?: number;
      stockQuantity?: number;
      sku?: string;
      isActive?: boolean;
    }
  ) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    if (!store) {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko tidak ditemukan.');
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });

    if (!variant || variant.product.storeId !== store.id) {
      throw new AppError(404, 'NOT_FOUND', 'Varian produk tidak ditemukan di gerai Anda.');
    }

    const updateData: any = {};
    if (input.label !== undefined) updateData.label = input.label.trim();
    if (input.price !== undefined) updateData.price = new Prisma.Decimal(input.price);
    if (input.stockQuantity !== undefined) updateData.stockQuantity = input.stockQuantity;
    if (input.sku !== undefined) updateData.sku = input.sku?.trim() || null;
    if (input.isActive !== undefined) updateData.isActive = input.isActive;

    const updated = await prisma.productVariant.update({
      where: { id: variantId },
      data: updateData,
    });

    return {
      id: updated.id,
      label: updated.label,
      price: Number(updated.price),
      stock_quantity: updated.stockQuantity,
      is_active: updated.isActive,
    };
  }

  async getMerchantOrders(userId: string, statusFilter?: string) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    if (!store) {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko tidak ditemukan.');
    }

    const where: any = { storeId: store.id };
    if (statusFilter && statusFilter !== 'all') {
      const mapping: Record<string, OrderStatus[]> = {
        pending: [OrderStatus.PENDING_MERCHANT_CONFIRMATION],
        accepted: [OrderStatus.ACCEPTED],
        ready: [OrderStatus.READY_FOR_PICKUP, OrderStatus.OUT_FOR_DELIVERY],
        completed: [OrderStatus.COMPLETED],
        cancelled: [OrderStatus.CANCELLED, OrderStatus.REJECTED],
      };
      if (mapping[statusFilter]) {
        where.status = { in: mapping[statusFilter] };
      }
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        statusHistory: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    return orders.map((o) => ({
      id: o.id,
      checkout_id: o.checkoutId,
      status: o.status,
      payment_method: o.paymentMethod,
      payment_status: o.paymentStatus,
      delivery_method: o.deliveryMethod,
      delivery_fee: Number(o.deliveryFee),
      subtotal: Number(o.subtotal),
      discount_amount: Number(o.discountAmount),
      grand_total: Number(o.grandTotal),
      buyer_name: o.buyerNameSnapshot,
      buyer_phone: o.buyerPhoneSnapshot,
      handover_location: o.handoverLocationSnapshot,
      buyer_note: o.buyerNote,
      created_at: o.createdAt.toISOString(),
      items: o.items.map((it) => ({
        id: it.id,
        product_name: it.productNameSnapshot,
        variant_label: it.variantLabelSnapshot,
        unit_price: Number(it.unitPriceSnapshot),
        quantity: it.quantity,
        line_total: Number(it.lineTotal),
      })),
    }));
  }

  async acceptOrder(userId: string, orderId: string) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order || !store || order.storeId !== store.id) {
      throw new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan di gerai Anda.');
    }

    if (order.status !== OrderStatus.PENDING_MERCHANT_CONFIRMATION) {
      throw new AppError(400, 'BAD_REQUEST', `Pesanan dengan status ${order.status} tidak dapat diterima ulang.`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.ACCEPTED },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: OrderStatus.PENDING_MERCHANT_CONFIRMATION,
          toStatus: OrderStatus.ACCEPTED,
          changedBy: userId,
          note: 'Pesanan diterima oleh penjual dan sedang disiapkan',
        },
      });

      return ord;
    });

    return { order_id: updated.id, status: updated.status };
  }

  async rejectOrder(userId: string, orderId: string, reason?: string) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!order || !store || order.storeId !== store.id) {
      throw new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan di gerai Anda.');
    }

    if (order.status !== OrderStatus.PENDING_MERCHANT_CONFIRMATION) {
      throw new AppError(400, 'BAD_REQUEST', `Pesanan dengan status ${order.status} tidak dapat ditolak.`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      // 1. Restore stock
      for (const item of order.items) {
        if (item.productVariantId) {
          await tx.productVariant.update({
            where: { id: item.productVariantId },
            data: {
              stockQuantity: {
                increment: item.quantity,
              },
            },
          });
        }
      }

      // 2. Update order status
      const ord = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.REJECTED },
      });

      // 3. Record status history
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: OrderStatus.PENDING_MERCHANT_CONFIRMATION,
          toStatus: OrderStatus.REJECTED,
          changedBy: userId,
          note: reason || 'Pesanan ditolak oleh penjual.',
        },
      });

      return ord;
    });

    return { order_id: updated.id, status: updated.status };
  }

  async readyForPickup(userId: string, orderId: string) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order || !store || order.storeId !== store.id) {
      throw new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan di gerai Anda.');
    }

    if (order.status !== OrderStatus.ACCEPTED) {
      throw new AppError(400, 'BAD_REQUEST', 'Siap-ambil hanya dari status accepted.');
    }

    if (order.deliveryMethod !== DeliveryMethod.PICKUP) {
      throw new AppError(400, 'BAD_REQUEST', 'Pesanan antar pakai out-for-delivery.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.READY_FOR_PICKUP },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: OrderStatus.READY_FOR_PICKUP,
          changedBy: userId,
          note: 'Barang pesanan telah siap diambil di lokasi gerai toko',
        },
      });

      return ord;
    });

    return { order_id: updated.id, status: updated.status };
  }

  async outForDelivery(userId: string, orderId: string) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order || !store || order.storeId !== store.id) {
      throw new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan di gerai Anda.');
    }

    if (order.status !== OrderStatus.ACCEPTED) {
      throw new AppError(400, 'BAD_REQUEST', 'Antar hanya dari status accepted.');
    }

    if (order.deliveryMethod !== DeliveryMethod.MERCHANT_DELIVERY) {
      throw new AppError(400, 'BAD_REQUEST', 'Pesanan ambil-sendiri pakai ready-for-pickup.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.OUT_FOR_DELIVERY },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: OrderStatus.OUT_FOR_DELIVERY,
          changedBy: userId,
          note: 'Barang pesanan sedang diantar oleh kurir toko ke lokasi penyerahan COD',
        },
      });

      return ord;
    });

    return { order_id: updated.id, status: updated.status };
  }

  async markPaid(userId: string, orderId: string) {
    const store = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order || !store || order.storeId !== store.id) {
      throw new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan di gerai Anda.');
    }

    if (order.paymentStatus === PaymentStatus.PAID) {
      throw new AppError(400, 'BAD_REQUEST', 'Sudah lunas.');
    }

    const terminalStatuses: OrderStatus[] = [
      OrderStatus.COMPLETED,
      OrderStatus.CANCELLED,
      OrderStatus.REJECTED,
    ];
    if (terminalStatuses.includes(order.status)) {
      throw new AppError(400, 'BAD_REQUEST', 'Pesanan sudah final.');
    }

    const nextStatus = order.status === OrderStatus.RECEIVED_BY_BUYER
      ? OrderStatus.COMPLETED
      : order.status;

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: {
          paymentStatus: PaymentStatus.PAID,
          status: nextStatus,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: nextStatus,
          changedBy: userId,
          note: nextStatus === OrderStatus.COMPLETED
            ? 'Tunai diterima merchant. Barang sudah diterima pembeli, pesanan selesai (COMPLETED).'
            : 'Tunai diterima merchant.',
        },
      });

      return ord;
    });

    return {
      order_id: updated.id,
      status: updated.status,
      payment_status: updated.paymentStatus,
    };
  }
}

export const merchantService = new MerchantService();
