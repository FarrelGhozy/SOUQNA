import 'dart:convert';
import 'package:flutter/foundation.dart' hide Category;
import 'package:flutter/services.dart' show rootBundle;
import 'package:shared_preferences/shared_preferences.dart';
import '../models/app_models.dart';

/// Penyimpanan mock terpusat (assets/mocks/*.json + SharedPreferences per-user).
/// Hanya dipakai oleh layer `core/services/*`, dilarang di-import langsung dari UI.
class MockStore {
  MockStore._();
  static final MockStore instance = MockStore._();

  static const _cartPrefix = 'souqna:cart:';
  static const _stockOvKey = 'souqna:stock-overrides';
  static const _voucherOvKey = 'souqna:voucher-used-counts';
  static const _wishlistKey = 'souqna:wishlist-map';
  static const _storeOvKey = 'souqna:store-overrides';

  Future<void>? _loadFuture;
  bool _loaded = false;

  // Seed JSON
  List<Category> categoriesSeed = [];
  List<StoreMock> storesSeed = [];
  List<ProductMock> productsSeed = [];
  List<UserMock> usersSeed = [];
  List<VoucherMock> vouchersSeed = [];
  List<CartLine> initialCartSeed = [];

  // Runtime state & overrides
  final List<StoreMock> extraStores = [];
  final Map<String, StoreMock> storeOv = {};
  final List<ProductMock> extraProducts = [];
  final Map<String, Map<String, String?>> prodOv = {};
  final Map<String, VariantMock> varOv = {};
  final Map<String, List<VariantMock>> addedVars = {};
  final Set<String> deletedProd = {};

  final Map<String, List<CartLine>> userCarts = {};
  final Map<String, int> stockOv = {};
  final List<OrderMock> orders = [];
  final Map<String, Set<String>> wishlist = {};
  final List<ReviewMock> reviews = [];
  final List<ConversationMock> convs = [];
  final List<MessageMock> msgs = [];
  final Map<String, DateTime> lastReadMap = {};

  int orderSeq = 2;

  Future<void> ensureLoaded() {
    if (_loaded) return Future<void>.value();
    return _loadFuture ??= _loadAll();
  }

  /// Reset in-memory state (berguna untuk unit test terisolasi).
  void resetForTest() {
    _loaded = false;
    _loadFuture = null;
    extraStores.clear();
    storeOv.clear();
    extraProducts.clear();
    prodOv.clear();
    varOv.clear();
    addedVars.clear();
    deletedProd.clear();
    userCarts.clear();
    stockOv.clear();
    orders.clear();
    wishlist.clear();
    reviews.clear();
    convs.clear();
    msgs.clear();
    lastReadMap.clear();
    orderSeq = 2;
  }

  static String _resolveSeedDate(Map<String, dynamic> row, DateTime now) {
    final raw = row['created_at']?.toString();
    if (raw != null && raw.isNotEmpty) return raw;
    final mins = row['relative_minutes'];
    final offset = mins is num ? mins.toInt() : 0;
    return now.add(Duration(minutes: offset)).toIso8601String();
  }

  static FulfillmentMethod _parseMethod(dynamic raw) =>
      raw == 'merchant_delivery' ? FulfillmentMethod.merchantDelivery : FulfillmentMethod.pickup;

  Future<void> _loadAll() async {
    try {
      final results = await Future.wait<String>([
        rootBundle.loadString('assets/mocks/categories.json'),
        rootBundle.loadString('assets/mocks/stores.json'),
        rootBundle.loadString('assets/mocks/products.json'),
        rootBundle.loadString('assets/mocks/users.json'),
        rootBundle.loadString('assets/mocks/vouchers.json'),
        rootBundle.loadString('assets/mocks/extras.json'),
      ]);

      categoriesSeed = (jsonDecode(results[0]) as List)
          .whereType<Map<String, dynamic>>()
          .map(Category.fromJson)
          .toList();
      storesSeed = (jsonDecode(results[1]) as List)
          .whereType<Map<String, dynamic>>()
          .map(StoreMock.fromJson)
          .toList();
      productsSeed = (jsonDecode(results[2]) as List)
          .whereType<Map<String, dynamic>>()
          .map(ProductMock.fromJson)
          .toList();
      usersSeed = (jsonDecode(results[3]) as List)
          .whereType<Map<String, dynamic>>()
          .map(UserMock.fromJson)
          .toList();
      vouchersSeed = (jsonDecode(results[4]) as List)
          .whereType<Map<String, dynamic>>()
          .map(VoucherMock.fromJson)
          .toList();

      final extras = jsonDecode(results[5]) as Map<String, dynamic>;
      final now = DateTime.now().toUtc();

      initialCartSeed = (extras['initial_cart'] as List? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(
            (c) => CartLine(
              id: (c['id'] ?? '').toString(),
              variantId: (c['product_variant_id'] ?? c['variant_id'] ?? '').toString(),
              quantity: c['quantity'] is num ? (c['quantity'] as num).toInt() : 1,
            ),
          )
          .where((c) => c.variantId.isNotEmpty)
          .toList();

      final orderItemsByOrder = <String, List<OrderItemMock>>{};
      for (final rawItem
          in (extras['order_items'] as List? ?? const []).whereType<Map<String, dynamic>>()) {
        final oid = (rawItem['order_id'] ?? '').toString();
        (orderItemsByOrder[oid] ??= []).add(
          OrderItemMock(
            (rawItem['product_name_snapshot'] ?? '').toString(),
            (rawItem['variant_options_snapshot'] ?? '').toString(),
            rawItem['quantity'] is num ? (rawItem['quantity'] as num).toInt() : 1,
            rawItem['line_total'] is num ? (rawItem['line_total'] as num).toInt() : 0,
            id: (rawItem['id'] ?? '').toString(),
            productId: (rawItem['product_id'] ?? '').toString(),
          ),
        );
      }

      orders
        ..clear()
        ..addAll(
          (extras['orders'] as List? ?? const []).whereType<Map<String, dynamic>>().map((o) {
            final oid = (o['id'] ?? '').toString();
            final hist = (o['history'] as List? ?? const [])
                .whereType<Map<String, dynamic>>()
                .map(
                  (h) => HistoryMock(
                    (h['from'] ?? '').toString(),
                    (h['to'] ?? '').toString(),
                    h['note']?.toString(),
                    (h['created_at'] ?? '').toString(),
                  ),
                )
                .toList();
            return OrderMock(
              id: oid,
              storeId: (o['store_id'] ?? '').toString(),
              storeName: (o['store_name'] ?? '').toString(),
              buyerId: (o['buyer_id'] ?? '').toString(),
              buyerName: (o['buyer_name_snapshot'] ?? o['buyer_name'])?.toString(),
              buyerPhone: (o['buyer_phone_snapshot'] ?? o['buyer_phone'])?.toString(),
              status: (o['status'] ?? 'pending_merchant_confirmation').toString(),
              paymentStatus: (o['payment_status'] ?? 'unpaid').toString(),
              method: _parseMethod(o['delivery_method']),
              deliveryFee: o['delivery_fee'] is num ? (o['delivery_fee'] as num).toInt() : 0,
              subtotal: o['subtotal'] is num ? (o['subtotal'] as num).toInt() : 0,
              discount: o['discount_amount'] is num ? (o['discount_amount'] as num).toInt() : 0,
              items: orderItemsByOrder[oid] ?? const [],
              history: hist,
              handoverLocation: o['handover_location']?.toString(),
              createdAt: _resolveSeedDate(o, now),
            );
          }),
        );

      wishlist.clear();
      for (final w in (extras['wishlist'] as List? ?? const []).whereType<Map<String, dynamic>>()) {
        final uid = (w['user_id'] ?? '').toString();
        final pid = (w['product_id'] ?? '').toString();
        if (uid.isNotEmpty && pid.isNotEmpty) {
          (wishlist[uid] ??= <String>{}).add(pid);
        }
      }

      reviews
        ..clear()
        ..addAll(
          (extras['reviews'] as List? ?? const []).whereType<Map<String, dynamic>>().map(
                (r) => ReviewMock(
                  id: (r['id'] ?? '').toString(),
                  orderItemId: (r['order_item_id'] ?? '').toString(),
                  productId: (r['product_id'] ?? '').toString(),
                  buyerId: (r['buyer_id'] ?? '').toString(),
                  rating: r['rating'] is num ? (r['rating'] as num).toInt() : 5,
                  text: (r['review_text'] ?? '').toString(),
                  createdAt: _resolveSeedDate(r, now),
                ),
              ),
        );

      convs
        ..clear()
        ..addAll(
          (extras['conversations'] as List? ?? const []).whereType<Map<String, dynamic>>().map(
                (c) => ConversationMock(
                  id: (c['id'] ?? '').toString(),
                  buyerId: (c['buyer_id'] ?? '').toString(),
                  storeId: (c['store_id'] ?? '').toString(),
                  createdAt: _resolveSeedDate(c, now),
                ),
              ),
        );

      msgs
        ..clear()
        ..addAll(
          (extras['messages'] as List? ?? const []).whereType<Map<String, dynamic>>().map(
                (m) => MessageMock(
                  id: (m['id'] ?? '').toString(),
                  conversationId: (m['conversation_id'] ?? '').toString(),
                  senderId: (m['sender_id'] ?? '').toString(),
                  body: (m['body'] ?? '').toString(),
                  createdAt: _resolveSeedDate(m, now),
                ),
              ),
        );

      await loadPersistedStock();
      await loadPersistedVouchers();
      await loadPersistedWishlist();
      await loadPersistedStoreOverrides();
      _loaded = true;
    } catch (e) {
      debugPrint('Gagal memuat mock JSON: $e');
      _loadFuture = null;
    }
  }

  // --- Resolvers efektif ---
  StoreMock effectiveStore(StoreMock s) => storeOv[s.id] ?? s;

  List<StoreMock> allStores() => [...storesSeed, ...extraStores].map(effectiveStore).toList();

  ProductMock effectiveProduct(ProductMock p) {
    final ov = prodOv[p.id];
    final vars = <VariantMock>[
      for (final v in p.variants)
        VariantMock(
          varOv[v.id]?.id ?? v.id,
          varOv[v.id]?.label ?? v.label,
          varOv[v.id]?.price ?? v.price,
          stockOv[v.id] ?? varOv[v.id]?.stock ?? v.stock,
          varOv[v.id]?.isActive ?? v.isActive,
        ),
      ...(addedVars[p.id] ?? const []).map(
        (v) => VariantMock(v.id, v.label, v.price, stockOv[v.id] ?? v.stock, v.isActive),
      ),
    ];
    final deleted = deletedProd.contains(p.id);
    return ProductMock(
      id: p.id,
      storeId: p.storeId,
      categoryId: ov?['categoryId'] ?? p.categoryId,
      name: ov?['name'] ?? p.name,
      description: ov?['description'] ?? p.description,
      status: deleted ? 'hidden' : (ov?['status'] ?? p.status),
      imageUrl: ov?['imageUrl'] ?? p.imageUrl,
      createdAt: p.createdAt,
      variants: vars,
    );
  }

  List<ProductMock> allProducts() =>
      [...productsSeed, ...extraProducts].map(effectiveProduct).toList();

  ProductMock? rawProduct(String productId) {
    for (final p in [...productsSeed, ...extraProducts]) {
      if (p.id == productId) return p;
    }
    return null;
  }

  String? ownerProductOf(String variantId) {
    for (final p in [...productsSeed, ...extraProducts]) {
      if (p.variants.any((v) => v.id == variantId)) return p.id;
      if ((addedVars[p.id] ?? const []).any((v) => v.id == variantId)) return p.id;
    }
    if (varOv.containsKey(variantId)) {
      for (final p in allProducts()) {
        if (p.variants.any((v) => v.id == variantId)) return p.id;
      }
    }
    return null;
  }

  StoreMock? myStore(String ownerId) {
    for (final s in allStores()) {
      if (s.ownerId == ownerId) return s;
    }
    return null;
  }

  ({ProductMock p, VariantMock v, StoreMock? s})? resolveVariant(String variantId) {
    final stores = allStores();
    for (final p in allProducts()) {
      for (final v in p.variants) {
        if (v.id == variantId) {
          StoreMock? s;
          for (final st in stores) {
            if (st.id == p.storeId) {
              s = st;
              break;
            }
          }
          return (p: p, v: v, s: s);
        }
      }
    }
    return null;
  }

  int stockOf(String variantId, int base) => stockOv[variantId] ?? base;

  CartDetailed detailCartLine(CartLine c) {
    final r = resolveVariant(c.variantId);
    if (r == null) {
      return CartDetailed(
        id: c.id,
        variantId: c.variantId,
        quantity: c.quantity,
        productId: '',
        productName: '(varian dihapus)',
        storeId: '',
        storeName: '-',
        variantLabel: c.variantId,
        unitPrice: 0,
        stock: 0,
        variantActive: false,
        blockReason: 'Varian tidak ditemukan.',
      );
    }
    final stock = stockOf(r.v.id, r.v.stock);
    String? blocked;
    if (r.p.status != 'published') {
      blocked = 'Produk disembunyikan.';
    } else if (r.s == null || r.s!.status != 'active') {
      blocked = 'Toko nonaktif.';
    } else if (!r.v.isActive) {
      blocked = 'Varian nonaktif.';
    } else if (stock <= 0) {
      blocked = 'Stok habis.';
    } else if (c.quantity > stock) {
      blocked = 'Sisa stok $stock.';
    }
    return CartDetailed(
      id: c.id,
      variantId: c.variantId,
      quantity: c.quantity,
      productId: r.p.id,
      productName: r.p.name,
      storeId: r.p.storeId,
      storeName: r.s?.name ?? '-',
      variantLabel: r.v.label,
      unitPrice: r.v.price,
      stock: stock,
      imageUrl: r.p.imageUrl,
      deliveryAvailable: r.s?.deliveryAvailable ?? false,
      deliveryFee: r.s?.deliveryAvailable == true ? (r.s?.deliveryFee ?? 0) : 0,
      pickupLocation: r.s?.pickupLocation ?? '',
      variantActive: r.v.isActive,
      blockReason: blocked,
    );
  }

  // --- Helper voucher & pembulatan COD ---
  static int round100(num value) => (value / 100).round() * 100;

  int voucherAmount(String code, int subtotal) {
    final normalized = code.trim().toUpperCase();
    VoucherMock? found;
    for (final v in vouchersSeed) {
      if (v.code.toUpperCase() == normalized) {
        found = v;
        break;
      }
    }
    if (found == null) throw Exception('Kode voucher tidak ditemukan.');
    if (!found.isActive) throw Exception('Voucher tidak aktif.');
    if (found.usageLimit != null && found.usedCount >= found.usageLimit!) {
      throw Exception('Kuota voucher telah habis.');
    }
    final now = DateTime.now().toUtc();
    final starts = DateTime.tryParse(found.startsAt);
    final ends = DateTime.tryParse(found.endsAt);
    if (starts != null && now.isBefore(starts)) throw Exception('Voucher belum berlaku.');
    if (ends != null && now.isAfter(ends)) throw Exception('Voucher sudah kedaluwarsa.');
    if (subtotal < found.minimumSubtotal) {
      throw Exception('Minimum belanja voucher Rp${found.minimumSubtotal}.');
    }

    int discount;
    if (found.discountType.toLowerCase() == 'percentage') {
      discount = round100(subtotal * found.discountValue / 100);
      if (found.maximumDiscount != null && discount > found.maximumDiscount!) {
        discount = found.maximumDiscount!;
      }
    } else {
      discount = found.discountValue;
    }
    return discount > subtotal ? subtotal : discount;
  }

  // --- Persistensi SharedPreferences ---
  List<CartLine> getCart(String key) {
    if (!userCarts.containsKey(key)) {
      if (key == 'user-buyer-1') {
        userCarts[key] = initialCartSeed
            .map((c) => CartLine(id: c.id, variantId: c.variantId, quantity: c.quantity))
            .toList();
      } else {
        userCarts[key] = [];
      }
    }
    return userCarts[key]!;
  }

  Future<void> saveCart(String key) async {
    try {
      final sp = await SharedPreferences.getInstance();
      final list = userCarts[key];
      if (list == null) return;
      final jsonStr = jsonEncode(
        list.map((c) => {'id': c.id, 'variantId': c.variantId, 'quantity': c.quantity}).toList(),
      );
      await sp.setString('$_cartPrefix$key', jsonStr);
    } catch (_) {}
  }

  Future<void> loadPersistedCart(String key) async {
    try {
      final sp = await SharedPreferences.getInstance();
      final raw = sp.getString('$_cartPrefix$key');
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is List) {
          userCarts[key] = decoded
              .whereType<Map<String, dynamic>>()
              .map(
                (item) => CartLine(
                  id: item['id']?.toString() ?? 'cart-${DateTime.now().millisecondsSinceEpoch}',
                  variantId: item['variantId']?.toString() ?? '',
                  quantity: item['quantity'] is num ? (item['quantity'] as num).toInt() : 1,
                ),
              )
              .where((c) => c.variantId.isNotEmpty)
              .toList();
        }
      }
    } catch (_) {}
  }

  Future<void> saveStock() async {
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.setString(_stockOvKey, jsonEncode(stockOv));
    } catch (_) {}
  }

  Future<void> loadPersistedStock() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final raw = sp.getString(_stockOvKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          decoded.forEach((k, v) {
            if (v is num) stockOv[k] = v.toInt();
          });
        }
      }
    } catch (_) {}
  }

  Future<void> saveVoucherOverrides() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final map = <String, int>{};
      for (final v in vouchersSeed) {
        if (v.usedCount > 0) map[v.code] = v.usedCount;
      }
      await sp.setString(_voucherOvKey, jsonEncode(map));
    } catch (_) {}
  }

  Future<void> loadPersistedVouchers() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final raw = sp.getString(_voucherOvKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          decoded.forEach((code, count) {
            final idx = vouchersSeed.indexWhere((x) => x.code == code);
            if (idx >= 0 && count is num) {
              final cur = vouchersSeed[idx];
              vouchersSeed[idx] = VoucherMock(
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
                usedCount: count.toInt(),
              );
            }
          });
        }
      }
    } catch (_) {}
  }

  Future<void> saveWishlist() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final map = {for (final e in wishlist.entries) e.key: e.value.toList()};
      await sp.setString(_wishlistKey, jsonEncode(map));
    } catch (_) {}
  }

  Future<void> loadPersistedWishlist() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final raw = sp.getString(_wishlistKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          decoded.forEach((uid, list) {
            if (list is List) {
              wishlist[uid] = list.map((e) => e.toString()).where((e) => e.isNotEmpty).toSet();
            }
          });
        }
      }
    } catch (_) {}
  }

  Future<void> saveStoreOverrides() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final map = {
        for (final e in storeOv.entries)
          e.key: {
            'id': e.value.id,
            'name': e.value.name,
            'description': e.value.description,
            'pickup_location': e.value.pickupLocation,
            'delivery_available': e.value.deliveryAvailable,
            'delivery_fee': e.value.deliveryFee,
            'status': e.value.status,
            'owner_id': e.value.ownerId,
            'logo_url': e.value.logoUrl,
          }
      };
      await sp.setString(_storeOvKey, jsonEncode(map));
    } catch (_) {}
  }

  Future<void> loadPersistedStoreOverrides() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final raw = sp.getString(_storeOvKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          decoded.forEach((sid, val) {
            if (val is Map<String, dynamic>) {
              storeOv[sid] = StoreMock.fromJson(val);
            }
          });
        }
      }
    } catch (_) {}
  }

  Future<void> delay([int ms = 35]) => Future<void>.delayed(Duration(milliseconds: ms));
}
