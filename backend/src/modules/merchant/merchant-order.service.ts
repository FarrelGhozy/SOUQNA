import { DeliveryMethod, OrderStatus, PaymentStatus, type Prisma } from '@prisma/client';
import { Errors } from '../../lib/errors.js';
import { merchantRepository } from './merchant.repository.js';
import { merchantStoreService } from './merchant-store.service.js';

const MERCHANT_ORDER_STATUS_MAP: Record<string, OrderStatus[]> = {
  pending: [OrderStatus.PENDING_MERCHANT_CONFIRMATION],
  accepted: [OrderStatus.ACCEPTED],
  ready: [OrderStatus.READY_FOR_PICKUP, OrderStatus.OUT_FOR_DELIVERY],
  completed: [OrderStatus.COMPLETED],
  cancelled: [OrderStatus.CANCELLED, OrderStatus.REJECTED],
};

export class MerchantOrderService {
  private async requireStoreOrder(userId: string, orderId: string) {
    const store = await merchantRepository.findStoreByOwnerId(userId);
    const order = await merchantRepository.findOrderById(orderId);

    if (!order || !store || order.storeId !== store.id) {
      throw Errors.notFound('Pesanan tidak ditemukan di gerai Anda.');
    }

    return { store, order };
  }

  async getMerchantOrders(userId: string, statusFilter?: string) {
    const store = await merchantStoreService.requireOwnedStore(userId);
    const where: Prisma.OrderWhereInput = { storeId: store.id };

    if (statusFilter && statusFilter !== 'all') {
      const mapped = MERCHANT_ORDER_STATUS_MAP[statusFilter];
      if (mapped) {
        where.status = { in: mapped };
      }
    }

    const orders = await merchantRepository.findMerchantOrders(where);

    return orders.map((o) => ({
      id: o.id,
      checkout_id: o.checkoutId,
      store_id: o.storeId,
      buyer_id: o.buyerId,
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
    const { order } = await this.requireStoreOrder(userId, orderId);

    if (order.status !== OrderStatus.PENDING_MERCHANT_CONFIRMATION) {
      throw Errors.badRequest(
        `Pesanan dengan status ${order.status} tidak dapat diterima ulang.`
      );
    }

    const updated = await merchantRepository.runTransaction(async (tx) => {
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
    const store = await merchantRepository.findStoreByOwnerId(userId);
    const order = await merchantRepository.findOrderWithItemsById(orderId);

    if (!order || !store || order.storeId !== store.id) {
      throw Errors.notFound('Pesanan tidak ditemukan di gerai Anda.');
    }

    if (order.status !== OrderStatus.PENDING_MERCHANT_CONFIRMATION) {
      throw Errors.badRequest(`Pesanan dengan status ${order.status} tidak dapat ditolak.`);
    }

    const updated = await merchantRepository.runTransaction(async (tx) => {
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
        data: { status: OrderStatus.REJECTED },
      });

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
    const { order } = await this.requireStoreOrder(userId, orderId);

    if (order.status !== OrderStatus.ACCEPTED) {
      throw Errors.badRequest('Siap-ambil hanya dari status accepted.');
    }

    if (order.deliveryMethod !== DeliveryMethod.PICKUP) {
      throw Errors.badRequest('Pesanan antar pakai out-for-delivery.');
    }

    const updated = await merchantRepository.runTransaction(async (tx) => {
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
    const { order } = await this.requireStoreOrder(userId, orderId);

    if (order.status !== OrderStatus.ACCEPTED) {
      throw Errors.badRequest('Antar hanya dari status accepted.');
    }

    if (order.deliveryMethod !== DeliveryMethod.MERCHANT_DELIVERY) {
      throw Errors.badRequest('Pesanan ambil-sendiri pakai ready-for-pickup.');
    }

    const updated = await merchantRepository.runTransaction(async (tx) => {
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
    const { order } = await this.requireStoreOrder(userId, orderId);

    if (order.paymentStatus === PaymentStatus.PAID) {
      throw Errors.badRequest('Sudah lunas.');
    }

    const terminalStatuses: OrderStatus[] = [
      OrderStatus.COMPLETED,
      OrderStatus.CANCELLED,
      OrderStatus.REJECTED,
    ];
    if (terminalStatuses.includes(order.status)) {
      throw Errors.badRequest('Pesanan sudah final.');
    }

    const nextStatus =
      order.status === OrderStatus.RECEIVED_BY_BUYER ? OrderStatus.COMPLETED : order.status;

    const updated = await merchantRepository.runTransaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: {
          paymentStatus: PaymentStatus.PAID,
          status: nextStatus,
        },
      });

      // Selalu catat riwayat audit pelunasan (termasuk pelunasan lebih awal sebelum confirmReceived)
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: nextStatus,
          changedBy: userId,
          note:
            nextStatus === OrderStatus.COMPLETED
              ? 'Tunai diterima merchant. Barang sudah diterima pembeli, pesanan selesai (COMPLETED).'
              : 'Pembayaran tunai COD telah dikonfirmasi lunas oleh merchant, menunggu konfirmasi penerimaan pembeli.',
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

export const merchantOrderService = new MerchantOrderService();
