import '../auth/mock_auth.dart';
import '../config/app_config.dart';
import '../mocks/mock_store.dart';
import '../models/app_models.dart';
import '../network/api_exception.dart';
import '../network/dio_client.dart';
import '../network/token_storage.dart';
import 'cart_service.dart';
import 'catalog_service.dart';

class CheckoutService {
  CheckoutService({
    DioClient? client,
    MockStore? store,
    CatalogService? catalogService,
  })  : _client = client ?? DioClient.instance,
        _mock = store ?? MockStore.instance,
        _catalog = catalogService ?? CatalogService(client: client, store: store);

  final DioClient _client;
  final MockStore _mock;
  final CatalogService _catalog;

  Future<List<VoucherMock>> getVouchers() async {
    await _mock.ensureLoaded();
    await _mock.delay(25);
    return List<VoucherMock>.from(_mock.vouchersSeed);
  }

  Future<int> validateVoucher(String code, int subtotal) async {
    await _mock.ensureLoaded();
    await _mock.delay(30);
    return _mock.voucherAmount(code, subtotal);
  }

  Future<CheckoutPreview> validateCheckout({
    required List<CartLine> items,
    required Map<String, FulfillmentMethod> methods,
    required Map<String, String> locations,
    String? voucherCode,
  }) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) {
        throw const ApiException('Wajib login untuk checkout.');
      }
      try {
        final fulfillmentOptions = <String, String>{};
        methods.forEach((sid, m) {
          fulfillmentOptions[sid] =
              m == FulfillmentMethod.merchantDelivery ? 'MERCHANT_DELIVERY' : 'PICKUP';
        });
        final code = voucherCode?.trim();
        final res = await _client.dio.post<Map<String, dynamic>>(
          '/checkout/preview',
          data: <String, dynamic>{
            if (items.isNotEmpty)
              'items': items
                  .map((i) => <String, dynamic>{
                        'product_variant_id': i.variantId,
                        'quantity': i.quantity,
                      })
                  .toList(),
            'fulfillment_options': fulfillmentOptions,
            if (code != null && code.isNotEmpty) 'voucher_code': code,
          },
        );
        final d = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        final storesRaw = (d['stores'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final perStore = storesRaw.map((ps) {
          final mRaw = (ps['fulfillment_option'] ?? 'PICKUP').toString().toUpperCase();
          return StoreBreakdown(
            storeId: (ps['store_id'] ?? '').toString(),
            storeName: (ps['store_name'] ?? '').toString(),
            subtotal: ps['store_subtotal'] is num ? (ps['store_subtotal'] as num).toInt() : 0,
            discount: ps['discount_amount'] is num ? (ps['discount_amount'] as num).toInt() : 0,
            deliveryFee: ps['delivery_fee'] is num ? (ps['delivery_fee'] as num).toInt() : 0,
            method: mRaw == 'MERCHANT_DELIVERY'
                ? FulfillmentMethod.merchantDelivery
                : FulfillmentMethod.pickup,
          );
        }).toList();
        return CheckoutPreview(
          perStore: perStore,
          subtotal: d['subtotal'] is num ? (d['subtotal'] as num).toInt() : 0,
          discountTotal: d['discount_total'] is num ? (d['discount_total'] as num).toInt() : 0,
        );
      } catch (e) {
        throw ApiException.from(e, 'Gagal menghitung ringkasan checkout.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(45);
    final errors = <String>[];
    final lines = items.map(_mock.detailCartLine).toList();
    for (final l in lines) {
      if (l.productId.isEmpty) {
        errors.add('Varian ${l.variantId} tidak ditemukan.');
      } else if (l.blockReason != null) {
        errors.add('${l.productName} (${l.variantLabel}): ${l.blockReason}');
      } else if (l.quantity > l.stock) {
        errors.add('${l.productName} (${l.variantLabel}): sisa ${l.stock}.');
      }
    }

    final byStore = <String, List<CartDetailed>>{};
    for (final l in lines) {
      if (l.storeId.isEmpty) continue;
      (byStore[l.storeId] ??= []).add(l);
    }
    if (byStore.isEmpty && errors.isEmpty) errors.add('Keranjang kosong.');

    final allStores = _mock.allStores();
    for (final sid in byStore.keys) {
      final m = methods[sid];
      final st = allStores.where((x) => x.id == sid).firstOrNull;
      if (m == null) {
        errors.add('Pilih metode penyerahan untuk ${st?.name ?? sid}.');
      } else if (m == FulfillmentMethod.merchantDelivery) {
        if (st == null || !st.deliveryAvailable) {
          errors.add('${st?.name ?? sid} tidak melayani pengantaran.');
        } else if ((locations[sid] ?? '').trim().isEmpty) {
          errors.add('Isi lokasi serah terima untuk ${st.name}.');
        }
      }
    }

    final subtotal = lines.fold<int>(0, (s, l) => s + l.lineTotal);
    var discount = 0;
    final code = voucherCode?.trim().toUpperCase();
    if (code != null && code.isNotEmpty) {
      try {
        discount = _mock.voucherAmount(code, subtotal);
      } catch (e) {
        errors.add('Voucher: ${e.toString().replaceFirst('Exception: ', '')}');
      }
    }

    if (errors.isNotEmpty) throw ApiException(errors.join(' '));

    final storeIds = byStore.keys.toList();
    var remainingDiscount = discount;
    final perStore = <StoreBreakdown>[];
    for (var i = 0; i < storeIds.length; i++) {
      final sid = storeIds[i];
      final group = byStore[sid]!;
      final st = allStores.firstWhere((x) => x.id == sid);
      final stSubtotal = group.fold<int>(0, (s, l) => s + l.lineTotal);
      final stDiscount = i == storeIds.length - 1
          ? remainingDiscount
          : (subtotal > 0 ? MockStore.round100(discount * stSubtotal / subtotal) : 0);
      final safeDiscount = stDiscount > stSubtotal ? stSubtotal : stDiscount;
      remainingDiscount -= safeDiscount;

      final method = methods[sid]!;
      final fee =
          (method == FulfillmentMethod.merchantDelivery && st.deliveryAvailable) ? st.deliveryFee : 0;

      perStore.add(
        StoreBreakdown(
          storeId: sid,
          storeName: st.name,
          subtotal: stSubtotal,
          discount: safeDiscount,
          deliveryFee: fee,
          method: method,
        ),
      );
    }

    return CheckoutPreview(
      perStore: perStore,
      subtotal: subtotal,
      discountTotal: discount,
    );
  }

  Future<CheckoutResult> checkout({
    required Map<String, FulfillmentMethod> methods,
    required Map<String, String> locations,
    String? voucherCode,
    String? buyerNote,
  }) async {
    if (!AppConfig.useMock) {
      final me = MockAuth.instance.session.value;
      if (me == null || !TokenStorage.instance.hasToken) {
        throw const ApiException('Wajib login untuk checkout.');
      }
      try {
        final fulfillmentOptions = <String, String>{};
        final handoverLocations = <String, String>{};
        final nonEmptyLocs = <String>[];
        methods.forEach((sid, m) {
          fulfillmentOptions[sid] =
              m == FulfillmentMethod.merchantDelivery ? 'MERCHANT_DELIVERY' : 'PICKUP';
          final loc = (locations[sid] ?? '').trim();
          if (m == FulfillmentMethod.merchantDelivery && loc.isEmpty) {
            throw const ApiException('Isi lokasi serah terima untuk pengantaran toko.');
          }
          final resolvedLoc = loc.isNotEmpty
              ? loc
              : (m == FulfillmentMethod.pickup ? 'Ambil di Gerai Toko' : 'Area Kampus UNIDA Gontor');
          handoverLocations[sid] = resolvedLoc;
          if (loc.isNotEmpty) nonEmptyLocs.add(loc);
        });
        final handoverLocation =
            nonEmptyLocs.isNotEmpty ? nonEmptyLocs.join(' · ') : 'Ambil di Gerai Toko';
        final code = voucherCode?.trim();
        final note = buyerNote?.trim();

        final res = await _client.dio.post<Map<String, dynamic>>(
          '/checkout',
          data: <String, dynamic>{
            'fulfillment_options': fulfillmentOptions,
            'handover_location': handoverLocation,
            'handover_locations': handoverLocations,
            if (note != null && note.isNotEmpty) 'buyer_note': note,
            if (code != null && code.isNotEmpty) 'voucher_code': code,
          },
        );
        final d = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        final storesList = await _catalog.getStores().catchError((_) => <StoreMock>[]);
        final storeNames = {for (final s in storesList) s.id: s.name};

        final rawOrders = (d['orders'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final placed = rawOrders.map((o) {
          final sid = (o['store_id'] ?? '').toString();
          return PlacedOrder(
            id: (o['order_id'] ?? o['id'] ?? '').toString(),
            storeId: sid,
            storeName: storeNames[sid] ?? sid,
            grandTotal: o['grand_total'] is num ? (o['grand_total'] as num).toInt() : 0,
            method: methods[sid] ?? FulfillmentMethod.pickup,
          );
        }).toList();

        CartService.cartCount.value = 0;
        return CheckoutResult(
          code: (d['checkout_code'] ?? '').toString(),
          orders: placed,
        );
      } catch (e) {
        throw ApiException.from(e, 'Checkout gagal diproses.');
      }
    }

    await _mock.ensureLoaded();
    final me = MockAuth.instance.session.value;
    if (me == null) throw const ApiException('Wajib login untuk checkout.');

    await _mock.delay(70);
    final cart = _mock.getCart(me.id);
    // Hanya ikutkan item yang purchasable (parity FE CheckoutPage).
    final purchasableLines =
        cart.where((c) => _mock.detailCartLine(c).purchasable).toList();
    if (purchasableLines.isEmpty) {
      throw const ApiException('Tidak ada item valid di keranjang yang dapat dicheckout.');
    }

    final prev = await validateCheckout(
      items: purchasableLines,
      methods: methods,
      locations: locations,
      voucherCode: voucherCode,
    );

    final nowIso = DateTime.now().toUtc().toIso8601String();
    final placed = <PlacedOrder>[];
    final checkoutCode = 'CHK-${DateTime.now().millisecondsSinceEpoch % 1000000}';
    final note = buyerNote?.trim();

    // Mutasi stok & buat 1 order per toko
    for (final ps in prev.perStore) {
      final storeLines = purchasableLines.where((c) {
        final r = _mock.resolveVariant(c.variantId);
        return r != null && r.p.storeId == ps.storeId;
      }).toList();

      final orderItems = <OrderItemMock>[];
      for (final l in storeLines) {
        final r = _mock.resolveVariant(l.variantId)!;
        final curStock = _mock.stockOf(r.v.id, r.v.stock);
        _mock.stockOv[r.v.id] = (curStock - l.quantity).clamp(0, 999999);
        orderItems.add(
          OrderItemMock(
            r.p.name,
            r.v.label,
            l.quantity,
            r.v.price * l.quantity,
            id: 'oi-${DateTime.now().millisecondsSinceEpoch}-${r.v.id}',
            productId: r.p.id,
          ),
        );
      }

      _mock.orderSeq += 1;
      final oid = 'ord-${_mock.orderSeq.toString().padLeft(2, '0')}';
      final loc = (locations[ps.storeId] ?? '').trim();
      final resolvedLoc = loc.isNotEmpty
          ? loc
          : (ps.method == FulfillmentMethod.pickup ? 'Ambil di gerai toko' : 'Kampus UNIDA Gontor');

      _mock.orders.add(
        OrderMock(
          id: oid,
          storeId: ps.storeId,
          storeName: ps.storeName,
          buyerId: me.id,
          buyerName: me.fullName,
          buyerPhone: me.phone,
          status: 'pending_merchant_confirmation',
          paymentStatus: 'unpaid',
          method: ps.method,
          deliveryFee: ps.deliveryFee,
          subtotal: ps.subtotal,
          discount: ps.discount,
          items: orderItems,
          history: [
            HistoryMock('created', 'pending_merchant_confirmation', 'Pesanan dibuat', nowIso),
          ],
          handoverLocation: resolvedLoc,
          buyerNote: note != null && note.isNotEmpty ? note : null,
          createdAt: nowIso,
        ),
      );
      placed.add(
        PlacedOrder(
          id: oid,
          storeId: ps.storeId,
          storeName: ps.storeName,
          grandTotal: ps.total,
          method: ps.method,
        ),
      );
    }

    // Increment kuota voucher & persist
    final vCode = voucherCode?.trim().toUpperCase();
    if (vCode != null && vCode.isNotEmpty && prev.discountTotal > 0) {
      final idx = _mock.vouchersSeed.indexWhere((x) => x.code.toUpperCase() == vCode);
      if (idx >= 0) {
        final cur = _mock.vouchersSeed[idx];
        _mock.vouchersSeed[idx] = VoucherMock(
          id: cur.id,
          code: cur.code,
          description: cur.description,
          discountType: cur.discountType,
          discountValue: cur.discountValue,
          maximumDiscount: cur.maximumDiscount,
          minimumSubtotal: cur.minimumSubtotal,
          startsAt: cur.startsAt,
          endsAt: cur.endsAt,
          isActive: cur.isActive,
          usageLimit: cur.usageLimit,
          usedCount: cur.usedCount + 1,
        );
        await _mock.saveVoucherOverrides();
      }
    }

    // Hapus item yang sudah dicheckout dari keranjang & simpan stok
    final orderedIds = purchasableLines.map((c) => c.id).toSet();
    cart.removeWhere((c) => orderedIds.contains(c.id));
    await _mock.saveStock();
    await _mock.saveCart(me.id);
    CartService.cartCount.value = cart.fold<int>(0, (s, e) => s + e.quantity);

    return CheckoutResult(code: checkoutCode, orders: placed);
  }
}
