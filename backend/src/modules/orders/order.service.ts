import { OrderStatus, PaymentStatus, type Prisma } from '@prisma/client';
import { Errors } from '../../lib/errors.js';
import { orderRepository } from './order.repository.js';

const ORDER_STATUS_GROUP_MAP: Record<string, OrderStatus[]> = {
  pending: [OrderStatus.PENDING_MERCHANT_CONFIRMATION],
  accepted: [OrderStatus.ACCEPTED],
  ready: [OrderStatus.READY_FOR_PICKUP, OrderStatus.OUT_FOR_DELIVERY],
  completed: [OrderStatus.COMPLETED],
  cancelled: [OrderStatus.CANCELLED, OrderStatus.REJECTED],
};

export class OrderService {
  async getBuyerOrders(buyerId: string, statusFilter?: string) {
    const where: Prisma.OrderWhereInput = { buyerId };

    if (statusFilter && statusFilter !== 'all') {
      const mappedStatuses = ORDER_STATUS_GROUP_MAP[statusFilter];
      if (mappedStatuses) {
        where.status = { in: mappedStatuses };
      }
    }

    const orders = await orderRepository.findBuyerOrders(where);

    return orders.map((o) => ({
      id: o.id,
      checkout_id: o.checkoutId,
      store_id: o.storeId,
      buyer_id: o.buyerId,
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
      created_at: o.createdAt.toISOString(),
      items: o.items.map((it) => ({
        id: it.id,
        product_id: it.productId,
        product_variant_id: it.productVariantId,
        product_name: it.productNameSnapshot,
        variant_label: it.variantLabelSnapshot,
        unit_price: Number(it.unitPriceSnapshot),
        quantity: it.quantity,
        line_total: Number(it.lineTotal),
        has_reviewed: Boolean(it.review),
      })),
      latest_history: o.statusHistory[0]
        ? {
            from_status: o.statusHistory[0].fromStatus,
            to_status: o.statusHistory[0].toStatus,
            note: o.statusHistory[0].note,
            created_at: o.statusHistory[0].createdAt.toISOString(),
          }
        : null,
    }));
  }

  async getBuyerOrderDetail(orderId: string, userId: string, isAdmin = false) {
    const order = await orderRepository.findOrderDetailById(orderId);
    if (!order) {
      throw Errors.notFound('Pesanan tidak ditemukan.');
    }

    const isStoreOwner = order.store.ownerId === userId;
    const isBuyer = order.buyerId === userId;

    if (!isBuyer && !isStoreOwner && !isAdmin) {
      throw Errors.forbidden('Akses ditolak: Anda tidak memiliki akses ke pesanan ini.');
    }

    return {
      id: order.id,
      checkout_id: order.checkoutId,
      store_id: order.storeId,
      buyer_id: order.buyerId,
      store: {
        id: order.store.id,
        owner_id: order.store.ownerId,
        name: order.store.name,
        slug: order.store.slug,
        pickup_location: order.store.pickupLocation,
        delivery_available: order.store.deliveryAvailable,
        delivery_fee: Number(order.store.deliveryFee),
      },
      status: order.status,
      payment_method: order.paymentMethod,
      payment_status: order.paymentStatus,
      delivery_method: order.deliveryMethod,
      delivery_fee: Number(order.deliveryFee),
      subtotal: Number(order.subtotal),
      discount_amount: Number(order.discountAmount),
      grand_total: Number(order.grandTotal),
      buyer_name: order.buyerNameSnapshot,
      buyer_phone: order.buyerPhoneSnapshot,
      handover_location: order.handoverLocationSnapshot,
      buyer_note: order.buyerNote,
      created_at: order.createdAt.toISOString(),
      updated_at: order.updatedAt.toISOString(),
      items: order.items.map((it) => ({
        id: it.id,
        product_id: it.productId,
        product_variant_id: it.productVariantId,
        product_name: it.productNameSnapshot,
        variant_label: it.variantLabelSnapshot,
        unit_price: Number(it.unitPriceSnapshot),
        quantity: it.quantity,
        line_total: Number(it.lineTotal),
        review: it.review
          ? {
              id: it.review.id,
              rating: it.review.rating,
              review_text: it.review.reviewText,
            }
          : null,
      })),
      status_history: order.statusHistory.map((h) => ({
        from_status: h.fromStatus,
        to_status: h.toStatus,
        note: h.note,
        created_at: h.createdAt.toISOString(),
      })),
    };
  }

  async cancelOrder(orderId: string, buyerId: string, note?: string) {
    const order = await orderRepository.findOrderWithItems(orderId);
    if (!order) {
      throw Errors.notFound('Pesanan tidak ditemukan.');
    }

    if (order.buyerId !== buyerId) {
      throw Errors.forbidden('Hanya pembeli pemesan yang dapat membatalkan pesanan ini.');
    }

    if (order.status !== OrderStatus.PENDING_MERCHANT_CONFIRMATION) {
      throw Errors.badRequest(
        'Pesanan tidak dapat dibatalkan karena telah diproses atau dikonfirmasi oleh penjual.'
      );
    }

    const updated = await orderRepository.runTransaction(async (tx) => {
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

      const ord = await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.CANCELLED,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: OrderStatus.PENDING_MERCHANT_CONFIRMATION,
          toStatus: OrderStatus.CANCELLED,
          changedBy: buyerId,
          note: note || 'Dibatalkan oleh pembeli sebelum pesanan dikonfirmasi',
        },
      });

      return ord;
    });

    return {
      order_id: updated.id,
      status: updated.status,
    };
  }

  async confirmReceived(orderId: string, buyerId: string) {
    const order = await orderRepository.findOrderById(orderId);
    if (!order) {
      throw Errors.notFound('Pesanan tidak ditemukan.');
    }

    if (order.buyerId !== buyerId) {
      throw Errors.forbidden(
        'Hanya pembeli pemesan yang dapat mengonfirmasi serah terima pesanan.'
      );
    }

    const allowableStatuses: OrderStatus[] = [
      OrderStatus.READY_FOR_PICKUP,
      OrderStatus.OUT_FOR_DELIVERY,
    ];

    if (!allowableStatuses.includes(order.status)) {
      throw Errors.badRequest(
        `Pesanan dengan status ${order.status} tidak dapat dikonfirmasi penerimaannya.`
      );
    }

    const nextStatus =
      order.paymentStatus === PaymentStatus.PAID
        ? OrderStatus.COMPLETED
        : OrderStatus.RECEIVED_BY_BUYER;

    const updated = await orderRepository.runTransaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: {
          status: nextStatus,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: nextStatus,
          changedBy: buyerId,
          note:
            nextStatus === OrderStatus.COMPLETED
              ? 'Barang diterima oleh pembeli di titik temu COD, pesanan selesai dan pembayaran tunai lunas.'
              : 'Barang telah diterima oleh pembeli di titik temu COD, menunggu konfirmasi pelunasan tunai dari penjual.',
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

export const orderService = new OrderService();
