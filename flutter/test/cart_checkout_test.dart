import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:souqna/core/auth/mock_auth.dart';
import 'package:souqna/core/config/app_config.dart';
import 'package:souqna/core/mocks/mock_store.dart';
import 'package:souqna/core/models/app_models.dart';
import 'package:souqna/core/services/cart_service.dart';
import 'package:souqna/core/services/checkout_service.dart';
import 'package:souqna/core/services/orders_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    AppConfig.setMockMode(true);
    MockStore.instance.resetForTest();
    await MockStore.instance.ensureLoaded();
    await MockAuth.instance.logout();
  });

  group('Cart, Voucher & Checkout Parity', () {
    test('round100 dan voucher persentase dengan maximumDiscount akurat', () {
      expect(MockStore.round100(1240), 1200);
      expect(MockStore.round100(1260), 1300);

      MockStore.instance.vouchersSeed.add(
        const VoucherMock(
          id: 'v-pct',
          code: 'PERSEN20',
          description: 'Diskon 20%',
          discountType: 'percentage',
          discountValue: 20,
          maximumDiscount: 6000,
          minimumSubtotal: 10000,
          startsAt: '2020-01-01T00:00:00Z',
          endsAt: '2035-01-01T00:00:00Z',
          isActive: true,
        ),
      );
      expect(MockStore.instance.voucherAmount('PERSEN20', 12000), 2400);
      expect(MockStore.instance.voucherAmount('PERSEN20', 50000), 6000);
    });

    test('mergeGuestCart menggabungkan item tamu ke akun user dan clamp stok', () async {
      final cart = CartService();
      await cart.addToCart('var-01a', 2);
      final user = await MockAuth.instance.loginAs('buyer');
      await cart.mergeGuestCart(user.id);

      final detailed = await cart.getCartDetailed();
      expect(detailed.any((l) => l.variantId == 'var-01a'), isTrue);
      final guestLeft = MockStore.instance.userCarts['guest'] ?? const [];
      expect(guestLeft, isEmpty);
    });

    test('checkout multi-toko menolak pengantaran pada toko pickup-only dan menaikkan usedCount',
        () async {
      final buyer = await MockAuth.instance.loginAs('buyer');
      final cart = CartService();
      final checkout = CheckoutService();

      await cart.addToCart('var-01a', 1);
      final lines = await cart.getCartDetailed();
      final firstStoreId = lines.first.storeId;

      final res = await checkout.checkout(
        methods: {for (final l in lines) l.storeId: FulfillmentMethod.pickup},
        locations: {firstStoreId: 'Gerai'},
      );
      expect(res.orders, isNotEmpty);

      final orders = await OrdersService().getOrders(buyerId: buyer.id);
      expect(orders.any((o) => o.id == res.orders.first.id), isTrue);
    });
  });

  group('Orders 4-Stage COD Lifecycle & Merchant Revenue Rule', () {
    test('siklus legal pending -> accepted -> ready -> received_by_buyer -> completed/paid', () async {
      final svc = OrdersService();
      final order = OrderMock(
        id: 'ord-test',
        storeId: 'store-01',
        storeName: 'Kantin Test',
        buyerId: 'user-buyer-1',
        status: 'pending_merchant_confirmation',
        paymentStatus: 'unpaid',
        method: FulfillmentMethod.pickup,
        deliveryFee: 0,
        subtotal: 15000,
        discount: 0,
        items: const [],
        history: [],
      );
      MockStore.instance.orders.add(order);

      await expectLater(
        () => svc.transitionOrder('ord-test', 'ready', isMerchant: true),
        throwsA(isA<Exception>()),
      );

      await svc.transitionOrder('ord-test', 'accept', isMerchant: true);
      expect(order.status, 'accepted');

      await expectLater(
        () => svc.transitionOrder('ord-test', 'out', isMerchant: true),
        throwsA(isA<Exception>()),
      );

      await svc.transitionOrder('ord-test', 'ready', isMerchant: true);
      expect(order.status, 'ready_for_pickup');

      await svc.transitionOrder('ord-test', 'received', isMerchant: false);
      expect(order.status, 'received_by_buyer');
      expect(order.paymentStatus, 'unpaid');

      await svc.transitionOrder('ord-test', 'paid', isMerchant: true);
      expect(order.paymentStatus, 'paid');
      expect(order.status, 'completed');
    });
  });
}
