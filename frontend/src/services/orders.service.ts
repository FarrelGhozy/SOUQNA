import type { Order, OrderAction, OrderItem, OrderStatusHistory, Store } from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import { AppApiError } from './http/api-error.js';
import { mapStoreFromBackend } from './mappers/catalog.mapper.js';
import {
  mapOrderFromBackend,
  mapOrderHistoryFromBackend,
  mapOrderItemFromBackend,
} from './mappers/order.mapper.js';
import { ordersMock } from '../mocks/adapter/orders.adapter.js';

export const ordersService = {
  async getOrders(): Promise<Order[]> {
    if (isMockActive()) return ordersMock.getOrders();
    const { data } = await http.get('/orders');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapOrderFromBackend);
  },

  async getOrder(id: string): Promise<{ order: Order | null; items: OrderItem[]; store?: Store }> {
    if (isMockActive()) return ordersMock.getOrder(id);
    try {
      const { data } = await http.get(`/orders/${id}`);
      const payload = data.data ?? {};
      const ord = mapOrderFromBackend(payload);
      const rawItems = Array.isArray(payload.items) ? payload.items : [];
      const items = rawItems.map((it: unknown) => mapOrderItemFromBackend(it, ord.id));
      const store =
        payload.store && typeof payload.store === 'object'
          ? mapStoreFromBackend(payload.store)
          : undefined;
      return { order: ord, items, store };
    } catch (err) {
      if (err instanceof AppApiError && err.status === 403) {
        throw new Error('Akses ditolak: pesanan ini bukan milik Anda.', { cause: err });
      }
      return { order: null, items: [] };
    }
  },

  async getOrderHistory(orderId: string): Promise<OrderStatusHistory[]> {
    if (isMockActive()) return ordersMock.getOrderHistory(orderId);
    const { data } = await http.get(`/orders/${orderId}`);
    const payload = data.data ?? {};
    const rows = Array.isArray(payload.status_history)
      ? payload.status_history
      : Array.isArray(payload.statusHistory)
        ? payload.statusHistory
        : [];
    return rows.map((h: unknown) => mapOrderHistoryFromBackend(h, orderId));
  },

  async transitionOrder(orderId: string, action: OrderAction): Promise<Order> {
    if (isMockActive()) return ordersMock.transitionOrder(orderId, action);

    switch (action) {
      case 'cancel':
        await http.post(`/orders/${orderId}/cancel`);
        break;
      case 'confirm-received':
        await http.post(`/orders/${orderId}/confirm-received`);
        break;
      case 'mark-paid':
        await http.post(`/merchant/orders/${orderId}/mark-paid`);
        break;
      case 'accept':
        await http.post(`/merchant/orders/${orderId}/accept`);
        break;
      case 'ready-for-pickup':
        await http.post(`/merchant/orders/${orderId}/ready-for-pickup`);
        break;
      case 'out-for-delivery':
        await http.post(`/merchant/orders/${orderId}/out-for-delivery`);
        break;
      case 'reject':
        await http.post(`/merchant/orders/${orderId}/reject`);
        break;
    }

    const res = await this.getOrder(orderId);
    if (!res.order) throw new Error('Pesanan tidak ditemukan.');
    return res.order;
  },
};
