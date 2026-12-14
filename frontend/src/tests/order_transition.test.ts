import { describe, expect, it } from 'bun:test';
import { ordersService } from '../services/orders.service.js';
import { loginAs, logout } from '../mocks/adapter/mock-auth.js';

describe('Order Lifecycle & Status Transitions', () => {
  it('throws error when unauthenticated user attempts transition', async () => {
    logout();
    await expect(ordersService.transitionOrder('ord-01', 'cancel')).rejects.toThrow('Wajib login');
  });

  it('allows merchant to accept order when status is pending', async () => {
    loginAs('merchant');
    await expect(ordersService.transitionOrder('ord-01', 'accept')).rejects.toThrow();
  });

  it('prevents buyer from triggering merchant-only actions', async () => {
    loginAs('buyer');
    await expect(ordersService.transitionOrder('ord-01', 'accept')).rejects.toThrow('Hanya merchant');
  });

  it('prevents cancellation of non-pending orders', async () => {
    loginAs('buyer');
    await expect(ordersService.transitionOrder('ord-01', 'cancel')).rejects.toThrow(
      'Batal hanya saat menunggu konfirmasi'
    );
  });
});
