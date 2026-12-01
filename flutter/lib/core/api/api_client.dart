import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' hide Category;
import 'package:flutter/services.dart' show rootBundle;
import 'package:shared_preferences/shared_preferences.dart';
import '../auth/mock_auth.dart';
import '../models/app_models.dart';

// Model dipakai UI lewat api_client (bukan import mocks langsung).
export '../models/app_models.dart'
    show Category, ProductMock, VariantMock, StoreMock, UserMock, VoucherMock;

// Mock-first: Dio terpasang, tapi useMock=true → kembalikan dummy lokal.
// Baca konfigurasi dari flutter/.env via `flutter run --dart-define-from-file=.env`.
bool useMock = const bool.fromEnvironment('USE_MOCK', defaultValue: true);
String apiBaseUrl = const String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://localhost:3000/api/v1',
);

void setMockMode(bool mock) {
  useMock = mock;
}

enum ProductSort { terbaru, termurah, termahal, nama }

class Paged<T> {
  final List<T> data;
  final int total;
  final int page;
  final int limit;
  const Paged(this.data, this.total, this.page, this.limit);
}

class CartLine {
  final String id;
  final String variantId;
  int quantity;
  CartLine({required this.id, required this.variantId, required this.quantity});
}

class CartDetailed {
  final String id;
  final String variantId;
  final int quantity;
  final String productId;
  final String productName;
  final String storeId;
  final String storeName;
  final String variantLabel;
  final int unitPrice;
  final int stock;
  final String? blockReason;
  CartDetailed({
    required this.id, required this.variantId, required this.quantity,
    required this.productId, required this.productName, required this.storeId,
    required this.storeName, required this.variantLabel, required this.unitPrice,
    required this.stock, this.blockReason,
  });
  int get lineTotal => unitPrice * quantity;
  bool get purchasable => blockReason == null;
}

enum FulfillmentMethod { pickup, merchantDelivery }

class StoreBreakdown {
  final String storeId;
  final String storeName;
  final int subtotal;
  final int discount;
  final int deliveryFee;
  final FulfillmentMethod method;
  StoreBreakdown({required this.storeId, required this.storeName, required this.subtotal, required this.discount, required this.deliveryFee, required this.method});
  int get total => subtotal - discount + deliveryFee;
}

class CheckoutPreview {
  final List<StoreBreakdown> perStore;
  final int subtotal;
  final int discountTotal;
  final int grandTotal;
  CheckoutPreview({required this.perStore, required this.subtotal, required this.discountTotal})
      : grandTotal = perStore.fold(0, (s, p) => s + p.total);
  int get deliveryTotal => perStore.fold(0, (s, p) => s + p.deliveryFee);
}

class PlacedOrder {
  final String id;
  final String storeId;
  final String storeName;
  final int grandTotal;
  final FulfillmentMethod method;
  PlacedOrder({required this.id, required this.storeId, required this.storeName, required this.grandTotal, required this.method});
}

class CheckoutResult {
  final String code;
  final List<PlacedOrder> orders;
  CheckoutResult({required this.code, required this.orders});
}

// --- Order + transisi COD dummy (aturan sama dengan web) ---
class OrderItemMock {
  final String name;
  final String variant;
  final int qty;
  final int total;
  final String id;
  final String productId;
  const OrderItemMock(this.name, this.variant, this.qty, this.total,
      {this.id = '', this.productId = ''});
}

class HistoryMock {
  final String from;
  final String to;
  final String? note;
  const HistoryMock(this.from, this.to, [this.note]);
}

class OrderMock {
  final String id;
  final String storeId;
  final String storeName;
  final String buyerId;
  String status;
  String paymentStatus;
  final FulfillmentMethod method;
  final int deliveryFee;
  final int subtotal;
  final int discount;
  final List<OrderItemMock> items;
  final List<HistoryMock> history;
  final String? handoverLocation;
  bool stockReturned = false;
  OrderMock({
    required this.id, required this.storeId, required this.storeName,
    required this.buyerId, required this.status, required this.paymentStatus,
    required this.method, required this.deliveryFee, required this.subtotal,
    required this.discount, required this.items, required this.history,
    this.handoverLocation,
  });
  int get grandTotal => subtotal - discount + deliveryFee;
}

// --- Wishlist/review/chat dummy (aturan sama dengan web) ---
class ReviewMock {
  final String id;
  final String orderItemId;
  final String productId;
  final String buyerId;
  final int rating;
  final String text;
  final String createdAt;
  const ReviewMock({
    required this.id, required this.orderItemId, required this.productId,
    required this.buyerId, required this.rating, required this.text,
    required this.createdAt,
  });
}

class ConversationMock {
  final String id;
  final String buyerId;
  final String storeId;
  final String createdAt;
  const ConversationMock({
    required this.id, required this.buyerId,
    required this.storeId, required this.createdAt,
  });
}

class MessageMock {
  final String id;
  final String conversationId;
  final String senderId;
  final String body;
  final String createdAt;
  const MessageMock({
    required this.id, required this.conversationId, required this.senderId,
    required this.body, required this.createdAt,
  });
}

class ApiClient {
  static final ApiClient instance = ApiClient();

  late final Dio dio;

  ApiClient({Dio? customDio}) {
    dio = customDio ??
        Dio(
          BaseOptions(
            baseUrl: apiBaseUrl,
            connectTimeout: const Duration(seconds: 10),
            receiveTimeout: const Duration(seconds: 10),
            headers: {'Content-Type': 'application/json'},
          ),
        );
    _setupInterceptors();
    _ensureInitialized();
  }

  void _setupInterceptors() {
    dio.interceptors.add(
      QueuedInterceptorsWrapper(
        onRequest: (options, handler) {
          final token = MockAuth.instance.accessToken;
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          return handler.next(options);
        },
        onError: (DioException error, handler) async {
          if (error.response?.statusCode == 401 &&
              !error.requestOptions.path.contains('/auth/login') &&
              !error.requestOptions.path.contains('/auth/register') &&
              !error.requestOptions.path.contains('/auth/refresh')) {
            final refreshToken = MockAuth.instance.refreshToken;
            if (refreshToken == null || refreshToken.isEmpty) {
              await MockAuth.instance.clearTokens();
              return handler.next(error);
            }

            try {
              final refreshDio = Dio(BaseOptions(baseUrl: apiBaseUrl));
              final res = await refreshDio.post('/auth/refresh', data: {
                'refresh_token': refreshToken,
              });

              final data = res.data['data'] as Map<String, dynamic>;
              final newAccessToken = data['access_token'] as String;
              final newRefreshToken = data['refresh_token'] as String;
              await MockAuth.instance.saveTokens(newAccessToken, newRefreshToken);

              final opts = error.requestOptions;
              opts.headers['Authorization'] = 'Bearer $newAccessToken';

              final cloneReq = await dio.request(
                opts.path,
                options: Options(
                  method: opts.method,
                  headers: opts.headers,
                ),
                data: opts.data,
                queryParameters: opts.queryParameters,
              );
              return handler.resolve(cloneReq);
            } catch (refreshErr) {
              await MockAuth.instance.clearTokens();
              return handler.next(error);
            }
          }
          return handler.next(error);
        },
      ),
    );
  }

  Future<void> _delay([int ms = 40]) =>
      Future<void>.delayed(Duration(milliseconds: ms));

  static Exception _apiError(Object err, [String fallback = 'Terjadi kesalahan pada server.']) {
    if (err is DioException) {
      final data = err.response?.data;
      if (data is Map && data['message'] != null && data['message'].toString().trim().isNotEmpty) {
        return Exception(data['message'].toString());
      }
      if (err.type == DioExceptionType.connectionTimeout ||
          err.type == DioExceptionType.receiveTimeout ||
          err.type == DioExceptionType.connectionError) {
        return Exception('Tidak dapat terhubung ke server ($apiBaseUrl). Pastikan backend berjalan.');
      }
      if (err.message != null && err.message!.isNotEmpty) {
        return Exception(err.message!);
      }
    }
    return Exception(err is Exception ? err.toString().replaceFirst('Exception: ', '') : fallback);
  }

  static UserMock _mapUserPayload(Map<String, dynamic> data, {String fallbackName = 'User'}) {
    final userMap = (data['user'] is Map<String, dynamic>) ? data['user'] as Map<String, dynamic> : data;
    final profMap = (data['profile'] is Map<String, dynamic>) ? data['profile'] as Map<String, dynamic> : null;
    final roles = (userMap['roles'] as List? ?? const []).map((r) => r.toString().toUpperCase()).toList();
    final hasStore = userMap['has_store'] == true;
    final role = roles.contains('ADMIN') ? 'admin' : (hasStore ? 'merchant' : 'buyer');
    final storeIdRaw = userMap['store_id'] ?? (data['store'] is Map ? (data['store'] as Map)['id'] : null);
    final phoneRaw = profMap?['phone'] ?? userMap['phone'];
    final locRaw = profMap?['default_location'] ?? userMap['default_location'];
    final avatarRaw = profMap?['avatar_url'] ?? userMap['avatar_url'];

    return UserMock(
      id: (userMap['id'] ?? '').toString(),
      fullName: (profMap?['full_name'] ?? userMap['full_name'] ?? fallbackName).toString(),
      email: (userMap['email'] ?? '').toString(),
      role: role,
      hasStore: hasStore,
      storeId: storeIdRaw != null && storeIdRaw.toString().isNotEmpty ? storeIdRaw.toString() : null,
      phone: phoneRaw != null && phoneRaw.toString().isNotEmpty ? phoneRaw.toString() : null,
      defaultLocation: locRaw != null && locRaw.toString().isNotEmpty ? locRaw.toString() : null,
      avatarUrl: avatarRaw != null && avatarRaw.toString().isNotEmpty ? avatarRaw.toString() : null,
    );
  }

  static final Map<String, ReviewMock> _orderItemReviewCache = {};

  static OrderMock _mapOrderFromBackend(Map<String, dynamic> o) {
    final storeMap = o['store'] is Map<String, dynamic> ? o['store'] as Map<String, dynamic> : null;
    final storeId = (storeMap?['id'] ?? o['store_id'] ?? '').toString();
    final storeName = (storeMap?['name'] ?? o['store_name'] ?? '-').toString();
    final methodRaw = (o['delivery_method'] ?? o['fulfillment_option'] ?? 'PICKUP').toString().toUpperCase();
    final method = methodRaw == 'MERCHANT_DELIVERY' ? FulfillmentMethod.merchantDelivery : FulfillmentMethod.pickup;

    final rawItems = (o['items'] as List? ?? const []).whereType<Map<String, dynamic>>();
    final items = rawItems.map((it) {
      final itemId = (it['id'] ?? '').toString();
      final revRaw = it['review'];
      if (revRaw is Map<String, dynamic> && itemId.isNotEmpty) {
        _orderItemReviewCache[itemId] = ReviewMock(
          id: (revRaw['id'] ?? '').toString(),
          orderItemId: itemId,
          productId: (it['product_id'] ?? '').toString(),
          buyerId: (o['buyer_id'] ?? '').toString(),
          rating: revRaw['rating'] is num ? (revRaw['rating'] as num).toInt() : 5,
          text: (revRaw['review_text'] ?? '').toString(),
          createdAt: (revRaw['created_at'] ?? DateTime.now().toIso8601String()).toString(),
        );
      }
      return OrderItemMock(
        (it['product_name'] ?? it['product_name_snapshot'] ?? '').toString(),
        (it['variant_label'] ?? it['variant_options_snapshot'] ?? '').toString(),
        it['quantity'] is num ? (it['quantity'] as num).toInt() : 1,
        it['line_total'] is num ? (it['line_total'] as num).toInt() : 0,
        id: itemId,
        productId: (it['product_id'] ?? '').toString(),
      );
    }).toList();

    final rawHist = (o['status_history'] as List? ?? const []).whereType<Map<String, dynamic>>();
    final history = rawHist
        .map((h) => HistoryMock(
              (h['from_status'] ?? '').toString().toLowerCase(),
              (h['to_status'] ?? '').toString().toLowerCase(),
              h['note']?.toString(),
            ))
        .toList();

    return OrderMock(
      id: (o['id'] ?? '').toString(),
      storeId: storeId,
      storeName: storeName,
      buyerId: (o['buyer_id'] ?? '').toString(),
      status: (o['status'] ?? 'PENDING_MERCHANT_CONFIRMATION').toString().toLowerCase(),
      paymentStatus: (o['payment_status'] ?? 'UNPAID').toString().toLowerCase(),
      method: method,
      deliveryFee: o['delivery_fee'] is num ? (o['delivery_fee'] as num).toInt() : 0,
      subtotal: o['subtotal'] is num ? (o['subtotal'] as num).toInt() : 0,
      discount: o['discount_amount'] is num ? (o['discount_amount'] as num).toInt() : 0,
      items: items,
      history: history,
      handoverLocation: o['handover_location']?.toString(),
    );
  }

  // --- Seed JSON mocks (dimuat dari assets/mocks/*.json & di-cache) ---
  static List<Category> _categoriesSeed = [];
  static List<StoreMock> _storesSeed = [];
  static List<ProductMock> _productsSeed = [];
  static List<UserMock> _usersSeed = [];
  static List<VoucherMock> _vouchersSeed = [];
  static List<CartLine> _initialCartSeed = [];
  static final List<OrderMock> _orders = [];
  static final Map<String, Set<String>> _wishlist = {};
  static final List<ReviewMock> _reviews = [];
  static final List<ConversationMock> _convs = [];
  static final List<MessageMock> _msgs = [];
  static Future<void>? _mocksLoadFuture;

  static List<UserMock> get seedUsers => _usersSeed;

  static Future<void> ensureMocksLoaded() => _mocksLoadFuture ??= _loadAllMocks();

  static String _resolveSeedDate(Map<String, dynamic> row, DateTime now) {
    final raw = row['created_at']?.toString();
    if (raw != null && raw.isNotEmpty) return raw;
    final mins = row['relative_minutes'];
    final offset = mins is num ? mins.toInt() : 0;
    return now.add(Duration(minutes: offset)).toIso8601String();
  }

  static FulfillmentMethod _parseMethod(dynamic raw) =>
      raw == 'merchant_delivery' ? FulfillmentMethod.merchantDelivery : FulfillmentMethod.pickup;

  static Future<void> _loadAllMocks() async {
    try {
      final results = await Future.wait([
        rootBundle.loadString('assets/mocks/categories.json'),
        rootBundle.loadString('assets/mocks/stores.json'),
        rootBundle.loadString('assets/mocks/products.json'),
        rootBundle.loadString('assets/mocks/users.json'),
        rootBundle.loadString('assets/mocks/vouchers.json'),
        rootBundle.loadString('assets/mocks/extras.json'),
      ]);

      _categoriesSeed = (jsonDecode(results[0]) as List)
          .whereType<Map<String, dynamic>>()
          .map(Category.fromJson)
          .toList();
      _storesSeed = (jsonDecode(results[1]) as List)
          .whereType<Map<String, dynamic>>()
          .map(StoreMock.fromJson)
          .toList();
      _productsSeed = (jsonDecode(results[2]) as List)
          .whereType<Map<String, dynamic>>()
          .map(ProductMock.fromJson)
          .toList();
      _usersSeed = (jsonDecode(results[3]) as List)
          .whereType<Map<String, dynamic>>()
          .map(UserMock.fromJson)
          .toList();
      _vouchersSeed = (jsonDecode(results[4]) as List)
          .whereType<Map<String, dynamic>>()
          .map(VoucherMock.fromJson)
          .toList();

      final extras = jsonDecode(results[5]) as Map<String, dynamic>;
      final now = DateTime.now().toUtc();

      _initialCartSeed = (extras['initial_cart'] as List? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map((c) => CartLine(
                id: (c['id'] ?? '').toString(),
                variantId: (c['product_variant_id'] ?? c['variant_id'] ?? '').toString(),
                quantity: (c['quantity'] is num ? (c['quantity'] as num).toInt() : 1),
              ))
          .where((c) => c.variantId.isNotEmpty)
          .toList();

      final orderItemsByOrder = <String, List<OrderItemMock>>{};
      for (final rawItem in (extras['order_items'] as List? ?? const []).whereType<Map<String, dynamic>>()) {
        final oid = (rawItem['order_id'] ?? '').toString();
        (orderItemsByOrder[oid] ??= []).add(OrderItemMock(
          (rawItem['product_name_snapshot'] ?? '').toString(),
          (rawItem['variant_options_snapshot'] ?? '').toString(),
          rawItem['quantity'] is num ? (rawItem['quantity'] as num).toInt() : 1,
          rawItem['line_total'] is num ? (rawItem['line_total'] as num).toInt() : 0,
          id: (rawItem['id'] ?? '').toString(),
          productId: (rawItem['product_id'] ?? '').toString(),
        ));
      }

      _orders
        ..clear()
        ..addAll((extras['orders'] as List? ?? const []).whereType<Map<String, dynamic>>().map((o) {
          final oid = (o['id'] ?? '').toString();
          final hist = (o['history'] as List? ?? const [])
              .whereType<Map<String, dynamic>>()
              .map((h) => HistoryMock(
                    (h['from'] ?? '').toString(),
                    (h['to'] ?? '').toString(),
                    h['note']?.toString(),
                  ))
              .toList();
          return OrderMock(
            id: oid,
            storeId: (o['store_id'] ?? '').toString(),
            storeName: (o['store_name'] ?? '').toString(),
            buyerId: (o['buyer_id'] ?? '').toString(),
            status: (o['status'] ?? 'pending_merchant_confirmation').toString(),
            paymentStatus: (o['payment_status'] ?? 'unpaid').toString(),
            method: _parseMethod(o['delivery_method']),
            deliveryFee: o['delivery_fee'] is num ? (o['delivery_fee'] as num).toInt() : 0,
            subtotal: o['subtotal'] is num ? (o['subtotal'] as num).toInt() : 0,
            discount: o['discount_amount'] is num ? (o['discount_amount'] as num).toInt() : 0,
            items: orderItemsByOrder[oid] ?? const [],
            history: hist,
          );
        }));

      _wishlist.clear();
      for (final w in (extras['wishlist'] as List? ?? const []).whereType<Map<String, dynamic>>()) {
        final uid = (w['user_id'] ?? '').toString();
        final pid = (w['product_id'] ?? '').toString();
        if (uid.isNotEmpty && pid.isNotEmpty) {
          (_wishlist[uid] ??= <String>{}).add(pid);
        }
      }

      _reviews
        ..clear()
        ..addAll((extras['reviews'] as List? ?? const []).whereType<Map<String, dynamic>>().map((r) => ReviewMock(
              id: (r['id'] ?? '').toString(),
              orderItemId: (r['order_item_id'] ?? '').toString(),
              productId: (r['product_id'] ?? '').toString(),
              buyerId: (r['buyer_id'] ?? '').toString(),
              rating: r['rating'] is num ? (r['rating'] as num).toInt() : 5,
              text: (r['review_text'] ?? '').toString(),
              createdAt: _resolveSeedDate(r, now),
            )));

      _convs
        ..clear()
        ..addAll((extras['conversations'] as List? ?? const []).whereType<Map<String, dynamic>>().map((c) => ConversationMock(
              id: (c['id'] ?? '').toString(),
              buyerId: (c['buyer_id'] ?? '').toString(),
              storeId: (c['store_id'] ?? '').toString(),
              createdAt: _resolveSeedDate(c, now),
            )));

      _msgs
        ..clear()
        ..addAll((extras['messages'] as List? ?? const []).whereType<Map<String, dynamic>>().map((m) => MessageMock(
              id: (m['id'] ?? '').toString(),
              conversationId: (m['conversation_id'] ?? '').toString(),
              senderId: (m['sender_id'] ?? '').toString(),
              body: (m['body'] ?? '').toString(),
              createdAt: _resolveSeedDate(m, now),
            )));

      await _loadPersistedStock();
      await _loadPersistedVouchers();
      await _loadPersistedCart(_currentCartKey);
      _notifyCart();
    } catch (e) {
      debugPrint('Gagal memuat mock JSON: $e');
    }
  }

  // --- Merchant dummy: toko/produk milik sendiri (in-memory + override) ---
  static final List<StoreMock> _extraStores = [];
  static final Map<String, StoreMock> _storeOv = {};
  static final List<ProductMock> _extraProducts = [];
  static final Map<String, Map<String, String?>> _prodOv = {};
  static final Map<String, VariantMock> _varOv = {};
  static final Map<String, List<VariantMock>> _addedVars = {};
  static final Set<String> _deletedProd = {};

  static StoreMock _effStoreStatic(StoreMock s) => _storeOv[s.id] ?? s;
  static List<StoreMock> _allStoresStatic() =>
      [..._storesSeed, ..._extraStores].map(_effStoreStatic).toList();

  static ProductMock _effStatic(ProductMock p) {
    final ov = _prodOv[p.id];
    final vars = <VariantMock>[
      for (final v in p.variants)
        VariantMock(_varOv[v.id]?.id ?? v.id, _varOv[v.id]?.label ?? v.label,
            _varOv[v.id]?.price ?? v.price, (_stockOv[v.id] ?? _varOv[v.id]?.stock ?? v.stock)),
      ...(_addedVars[p.id] ?? const []).map((v) =>
          VariantMock(v.id, v.label, v.price, (_stockOv[v.id] ?? v.stock))),
    ];
    final deleted = _deletedProd.contains(p.id);
    return ProductMock(
      id: p.id, storeId: p.storeId, categoryId: ov?['categoryId'] ?? p.categoryId,
      name: ov?['name'] ?? p.name, description: ov?['description'] ?? p.description,
      status: deleted ? 'hidden' : (ov?['status'] ?? p.status),
      imageUrl: ov?['imageUrl'] ?? p.imageUrl, createdAt: p.createdAt, variants: vars,
    );
  }

  static List<ProductMock> _allProductsStatic() =>
      [..._productsSeed, ..._extraProducts].map(_effStatic).toList();

  StoreMock _effStore(StoreMock s) => _effStoreStatic(s);
  List<StoreMock> _allStores() => _allStoresStatic();

  ProductMock _eff(ProductMock p) => _effStatic(p);
  List<ProductMock> _allProducts() => _allProductsStatic();

  ProductMock? _raw(String productId) {
    for (final p in [..._productsSeed, ..._extraProducts]) {
      if (p.id == productId) return p;
    }
    return null;
  }

  /// Cari id produk pemilik varian (termasuk varian tambahan/override).
  String? _ownerProductOf(String variantId) {
    for (final p in [..._productsSeed, ..._extraProducts]) {
      if (p.variants.any((v) => v.id == variantId)) return p.id;
      if ((_addedVars[p.id] ?? const []).any((v) => v.id == variantId)) {
        return p.id;
      }
    }
    if (_varOv.containsKey(variantId)) {
      for (final p in _allProducts()) {
        if (p.variants.any((v) => v.id == variantId)) return p.id;
      }
    }
    return null;
  }

  StoreMock? _myStore(String ownerId) {
    try {
      return _allStores().firstWhere((s) => s.ownerId == ownerId);
    } catch (_) {
      return null;
    }
  }

  Future<StoreMock?> getMyStore(String ownerId) async {
    if (!useMock) {
      try {
        final res = await dio.get('/merchant/store');
        final data = res.data['data'];
        if (data is! Map<String, dynamic>) return null;
        return StoreMock.fromJson({
          ...data,
          'owner_id': data['owner_id'] ?? ownerId,
        });
      } on DioException catch (e) {
        if (e.response?.statusCode == 404) return null;
        throw _apiError(e, 'Gagal memuat toko.');
      }
    }
    await ensureMocksLoaded();
    await _delay(30);
    return _myStore(ownerId);
  }

  Future<StoreMock> createMyStore({
    required String ownerId,
    required String name,
    String description = '',
    String logoUrl = '',
    required String pickupLocation,
    required bool deliveryAvailable,
    required int deliveryFee,
  }) async {
    if (!useMock) {
      try {
        final res = await dio.post('/merchant/store', data: {
          'name': name.trim(),
          'description': description.trim().isEmpty ? 'Toko merchant SOUQNA.' : description.trim(),
          'pickup_location': pickupLocation.trim(),
          'delivery_available': deliveryAvailable,
          'delivery_fee': deliveryAvailable ? deliveryFee : 0,
          if (logoUrl.trim().isNotEmpty) 'logo_url': logoUrl.trim(),
        });
        final data = res.data['data'] as Map<String, dynamic>;
        final st = StoreMock.fromJson({...data, 'owner_id': ownerId});
        await MockAuth.instance.attachStore(st.id);
        await getMe().catchError((_) => null);
        return st;
      } catch (e) {
        throw _apiError(e, 'Gagal membuat toko.');
      }
    }
    await ensureMocksLoaded();
    await _delay(60);
    if (_myStore(ownerId) != null) {
      throw Exception('Akun ini sudah memiliki toko — 1 akun hanya 1 toko.');
    }
    if (name.trim().length < 3) throw Exception('Nama toko minimal 3 karakter.');
    if (pickupLocation.trim().isEmpty) throw Exception('Lokasi pickup wajib diisi.');
    if (deliveryFee < 0) throw Exception('Biaya antar tidak valid.');
    final s = StoreMock(
      id: 'store-${DateTime.now().millisecondsSinceEpoch}',
      name: name.trim(), description: description.trim().isEmpty ? 'Toko merchant SOUQNA.' : description.trim(),
      pickupLocation: pickupLocation.trim(), deliveryAvailable: deliveryAvailable,
      deliveryFee: deliveryAvailable ? deliveryFee : 0, status: 'active', ownerId: ownerId,
    );
    _extraStores.add(s);
    return s;
  }

  Future<StoreMock> updateMyStore({
    required String ownerId,
    String? name,
    String? description,
    String? pickupLocation,
    bool? deliveryAvailable,
    int? deliveryFee,
  }) async {
    if (!useMock) {
      try {
        final res = await dio.patch('/merchant/store', data: {
          if (name != null) 'name': name.trim(),
          if (description != null) 'description': description.trim(),
          if (pickupLocation != null) 'pickup_location': pickupLocation.trim(),
          if (deliveryAvailable != null) 'delivery_available': deliveryAvailable,
          if (deliveryFee != null) 'delivery_fee': deliveryFee,
        });
        final data = res.data['data'] as Map<String, dynamic>;
        return StoreMock.fromJson({...data, 'owner_id': ownerId});
      } catch (e) {
        throw _apiError(e, 'Gagal memperbarui toko.');
      }
    }
    await ensureMocksLoaded();
    await _delay(50);
    final cur = _myStore(ownerId);
    if (cur == null) throw Exception('Belum punya toko.');
    if (name != null && name.trim().length < 3) {
      throw Exception('Nama toko minimal 3 karakter.');
    }
    if (pickupLocation != null && pickupLocation.trim().isEmpty) {
      throw Exception('Lokasi pickup wajib diisi.');
    }
    if (deliveryFee != null && deliveryFee < 0) throw Exception('Biaya antar tidak valid.');
    final upd = StoreMock(
      id: cur.id, name: (name ?? cur.name).trim(),
      description: (description ?? cur.description).trim(),
      pickupLocation: (pickupLocation ?? cur.pickupLocation).trim(),
      deliveryAvailable: deliveryAvailable ?? cur.deliveryAvailable,
      deliveryFee: (deliveryAvailable ?? cur.deliveryAvailable)
          ? (deliveryFee ?? cur.deliveryFee) : 0,
      status: cur.status, ownerId: cur.ownerId,
    );
    final i = _extraStores.indexWhere((e) => e.id == cur.id);
    if (i >= 0) {
      _extraStores[i] = upd;
    } else {
      _storeOv[cur.id] = upd;
    }
    return upd;
  }

  Future<List<ProductMock>> getMyProducts(String storeId) async {
    if (!useMock) {
      try {
        final res = await dio.get('/merchant/products');
        final items = (res.data['data'] as List? ?? const []);
        return items
            .whereType<Map<String, dynamic>>()
            .map((p) => ProductMock.fromJson({'store_id': storeId, ...p}))
            .toList();
      } catch (e) {
        throw _apiError(e, 'Gagal memuat daftar produk toko.');
      }
    }
    await ensureMocksLoaded();
    await _delay(40);
    final list = _allProducts().where((p) => p.storeId == storeId).toList();
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  Future<ProductMock> createMyProduct({
    required String storeId,
    required String ownerId,
    required String name,
    required String categoryId,
    String description = '',
    String status = 'draft',
    String imageUrl = '',
    required List<VariantMock> variants,
  }) async {
    if (!useMock) {
      try {
        final res = await dio.post('/merchant/products', data: {
          'category_id': categoryId,
          'name': name.trim(),
          'description': description.trim().isEmpty ? '-' : description.trim(),
          'status': status.toUpperCase(),
          'variants': variants
              .map((v) => {
                    'label': v.label.trim(),
                    'price': v.price,
                    'stock_quantity': v.stock,
                  })
              .toList(),
          if (imageUrl.trim().isNotEmpty)
            'images': [
              {'image_url': imageUrl.trim(), 'sort_order': 0}
            ],
        });
        final data = res.data['data'] as Map<String, dynamic>;
        return ProductMock.fromJson({'store_id': storeId, ...data});
      } catch (e) {
        throw _apiError(e, 'Gagal menambah produk.');
      }
    }
    await ensureMocksLoaded();
    await _delay(60);
    final st = _myStore(ownerId);
    if (st == null || st.id != storeId) throw Exception('Belum punya toko.');
    if (name.trim().length < 3) throw Exception('Nama produk minimal 3 karakter.');
    if (!['draft', 'published', 'hidden'].contains(status)) {
      throw Exception('Status tidak valid (draft/published/hidden).');
    }
    if (variants.isEmpty) throw Exception('Produk minimal punya 1 varian.');
    for (final v in variants) {
      if (v.label.trim().isEmpty) throw Exception('Label varian wajib diisi.');
      if (v.price < 0 || v.stock < 0) throw Exception('Harga/stok varian tidak valid.');
    }
    final id = 'prod-${DateTime.now().millisecondsSinceEpoch}';
    final p = ProductMock(
      id: id, storeId: storeId, categoryId: categoryId,
      name: name.trim(), description: description.trim().isEmpty ? '-' : description.trim(),
      status: status, imageUrl: imageUrl.trim().isEmpty ? 'https://picsum.photos/seed/$id/600/600' : imageUrl.trim(),
      createdAt: DateTime.now().toUtc().toIso8601String(),
      variants: [
        for (var i = 0; i < variants.length; i++)
          VariantMock('var-${DateTime.now().millisecondsSinceEpoch}-$i',
              variants[i].label.trim(), variants[i].price, variants[i].stock),
      ],
    );
    _extraProducts.add(p);
    return _eff(p);
  }

  Future<ProductMock> updateMyProduct({
    required String ownerId,
    required String productId,
    String? name,
    String? categoryId,
    String? description,
    String? status,
    String? imageUrl,
  }) async {
    if (!useMock) {
      try {
        final res = await dio.patch('/merchant/products/$productId', data: {
          if (name != null) 'name': name.trim(),
          if (categoryId != null) 'category_id': categoryId,
          if (description != null) 'description': description.trim(),
          if (status != null) 'status': status.toUpperCase(),
        });
        final data = res.data['data'] as Map<String, dynamic>;
        return ProductMock.fromJson(data);
      } catch (e) {
        throw _apiError(e, 'Gagal memperbarui produk.');
      }
    }
    await ensureMocksLoaded();
    await _delay(50);
    final st = _myStore(ownerId);
    if (st == null) throw Exception('Belum punya toko.');
    final live = _raw(productId);
    if (live == null) throw Exception('Produk tidak ditemukan.');
    if (live.storeId != st.id) throw Exception('Bukan produk tokomu.');
    if (name != null && name.trim().length < 3) {
      throw Exception('Nama produk minimal 3 karakter.');
    }
    if (status != null && !['draft', 'published', 'hidden'].contains(status)) {
      throw Exception('Status tidak valid (draft/published/hidden).');
    }
    final ov = Map<String, String?>.from(_prodOv[productId] ?? {});
    if (name != null) ov['name'] = name.trim();
    if (categoryId != null) ov['categoryId'] = categoryId;
    if (description != null) ov['description'] = description.trim();
    if (status != null) ov['status'] = status;
    if (imageUrl != null && imageUrl.trim().isNotEmpty) ov['imageUrl'] = imageUrl.trim();
    _prodOv[productId] = ov;
    return _eff(live);
  }

  Future<void> deleteMyProduct({required String ownerId, required String productId}) async {
    if (!useMock) {
      try {
        await dio.delete('/merchant/products/$productId');
        return;
      } catch (e) {
        throw _apiError(e, 'Gagal menghapus produk.');
      }
    }
    await ensureMocksLoaded();
    await _delay(50);
    final st = _myStore(ownerId);
    if (st == null) throw Exception('Belum punya toko.');
    final live = _raw(productId);
    if (live == null) throw Exception('Produk tidak ditemukan.');
    if (live.storeId != st.id) throw Exception('Bukan produk tokomu.');
    final i = _extraProducts.indexWhere((p) => p.id == productId);
    if (i >= 0) {
      _extraProducts.removeAt(i);
      _prodOv.remove(productId);
      _addedVars.remove(productId);
    } else {
      _deletedProd.add(productId); // arsip aman: hidden
    }
  }

  Future<VariantMock> createMyVariant({
    required String ownerId,
    required String productId,
    required String label,
    required int price,
    required int stock,
  }) async {
    if (!useMock) {
      try {
        final res = await dio.post('/merchant/products/$productId/variants', data: {
          'label': label.trim(),
          'price': price,
          'stock_quantity': stock,
        });
        return VariantMock.fromJson(res.data['data'] as Map<String, dynamic>);
      } catch (e) {
        throw _apiError(e, 'Gagal menambah varian.');
      }
    }
    await ensureMocksLoaded();
    await _delay(50);
    final st = _myStore(ownerId);
    if (st == null) throw Exception('Belum punya toko.');
    final live = _raw(productId);
    if (live == null) throw Exception('Produk tidak ditemukan.');
    if (live.storeId != st.id) throw Exception('Bukan produk tokomu.');
    if (label.trim().isEmpty) throw Exception('Label varian wajib diisi.');
    if (price < 0 || stock < 0) throw Exception('Harga/stok tidak valid.');
    final v = VariantMock('var-${DateTime.now().millisecondsSinceEpoch}',
        label.trim(), price, stock);
    (_addedVars[productId] ??= []).add(v);
    _stockOv[v.id] = stock;
    return v;
  }

  Future<VariantMock> updateMyVariant({
    required String ownerId,
    required String variantId,
    String? label,
    int? price,
    int? stock,
  }) async {
    if (!useMock) {
      try {
        final res = await dio.patch('/merchant/variants/$variantId', data: {
          if (label != null) 'label': label.trim(),
          if (price != null) 'price': price,
          if (stock != null) 'stock_quantity': stock,
        });
        return VariantMock.fromJson(res.data['data'] as Map<String, dynamic>);
      } catch (e) {
        throw _apiError(e, 'Gagal memperbarui varian.');
      }
    }
    await ensureMocksLoaded();
    await _delay(50);
    final st = _myStore(ownerId);
    if (st == null) throw Exception('Belum punya toko.');
    final pid = _ownerProductOf(variantId);
    if (pid == null) throw Exception('Varian tidak ditemukan.');
    final owner = _raw(pid);
    if (owner == null) throw Exception('Varian tidak ditemukan.');
    if (owner.storeId != st.id) throw Exception('Bukan produk tokomu.');
    // Nilai kini dari view efektif (untuk fallback field tak diubah).
    VariantMock? cur;
    for (final v in _eff(owner).variants) {
      if (v.id == variantId) cur = v;
    }
    if (cur == null) throw Exception('Varian tidak ditemukan.');
    if (label != null && label.trim().isEmpty) {
      throw Exception('Label varian wajib diisi.');
    }
    if (price != null && price < 0) throw Exception('Harga tidak valid.');
    if (stock != null && stock < 0) throw Exception('Stok tidak valid.');
    final upd = VariantMock(variantId, (label ?? cur.label).trim(),
        price ?? cur.price, stock ?? cur.stock);
    _varOv[variantId] = upd;
    _stockOv[variantId] = upd.stock;
    return upd;
  }

  Future<List<Category>> getCategories() async {
    if (!useMock) {
      final res = await dio.get('/categories');
      final list = res.data['data'] as List;
      return list.whereType<Map<String, dynamic>>().map(Category.fromJson).toList();
    }
    await ensureMocksLoaded();
    await _delay(60);
    return _categoriesSeed;
  }

  Future<List<StoreMock>> getStores() async {
    if (!useMock) {
      final res = await dio.get('/stores');
      final list = res.data['data'] as List;
      return list.whereType<Map<String, dynamic>>().map(StoreMock.fromJson).toList();
    }
    await ensureMocksLoaded();
    await _delay(60);
    return _allStores().where((s) => s.status == 'active').toList();
  }

  Future<Paged<ProductMock>> getProducts({
    String? q,
    String? categoryId,
    String? storeId,
    int? minPrice,
    int? maxPrice,
    ProductSort sort = ProductSort.terbaru,
    int page = 1,
    int limit = 12,
  }) async {
    if (!useMock) {
      String sortParam = 'created_desc';
      if (sort == ProductSort.termurah) sortParam = 'price_asc';
      else if (sort == ProductSort.termahal) sortParam = 'price_desc';
      else if (sort == ProductSort.nama) sortParam = 'name_asc';

      final res = await dio.get('/products', queryParameters: {
        if (q != null && q.isNotEmpty) 'q': q,
        if (categoryId != null && categoryId.isNotEmpty) 'category_id': categoryId,
        if (storeId != null && storeId.isNotEmpty) 'store_id': storeId,
        if (minPrice != null) 'min_price': minPrice,
        if (maxPrice != null) 'max_price': maxPrice,
        'sort': sortParam,
        'page': page,
        'limit': limit,
      });

      final items = (res.data['data'] as List)
          .whereType<Map<String, dynamic>>()
          .map(ProductMock.fromJson)
          .toList();

      final meta = res.data['meta'] as Map<String, dynamic>?;
      final total = (meta?['total_items'] ?? items.length) as int;
      return Paged(items, total, page, limit);
    }
    await ensureMocksLoaded();
    await _delay(60);
    final active = _allStores().where((s) => s.status == 'active').map((s) => s.id).toSet();
    var list = _allProducts().where((p) {
      if (p.status != 'published') return false;
      if (!active.contains(p.storeId)) return false;
      if (categoryId != null && categoryId.isNotEmpty && p.categoryId != categoryId) return false;
      if (storeId != null && storeId.isNotEmpty && p.storeId != storeId) return false;
      if (q != null && q.isNotEmpty) {
        final hay = '${p.name} ${p.description}'.toLowerCase();
        if (!hay.contains(q.toLowerCase())) return false;
      }
      if (minPrice != null || maxPrice != null) {
        final hasMatch = p.variants.any((v) {
          if (minPrice != null && v.price < minPrice) return false;
          if (maxPrice != null && v.price > maxPrice) return false;
          return true;
        });
        if (!hasMatch) return false;
      }
      return true;
    }).toList();

    list.sort((a, b) {
      switch (sort) {
        case ProductSort.termurah:
          return a.minPrice.compareTo(b.minPrice);
        case ProductSort.termahal:
          return b.minPrice.compareTo(a.minPrice);
        case ProductSort.nama:
          return a.name.compareTo(b.name);
        case ProductSort.terbaru:
          return DateTime.parse(b.createdAt).compareTo(DateTime.parse(a.createdAt));
      }
    });

    final lim = limit.clamp(1, 50);
    final pg = page < 1 ? 1 : page;
    final total = list.length;
    final start = (pg - 1) * lim;
    final data = start >= total ? <ProductMock>[] : list.skip(start).take(lim).toList();
    return Paged(data, total, pg, lim);
  }

  Future<ProductMock?> getProduct(String id) async {
    if (!useMock) {
      try {
        final res = await dio.get('/products/$id');
        final data = res.data['data'];
        if (data is! Map<String, dynamic>) return null;
        return ProductMock.fromJson(data);
      } catch (_) {
        return null;
      }
    }
    await ensureMocksLoaded();
    await _delay(60);
    try {
      final p = _allProducts().firstWhere((prod) => prod.id == id);
      final s = _allStores().firstWhere((st) => st.id == p.storeId);
      final me = MockAuth.instance.session.value;
      final isOwnerOrAdmin = me != null && (me.id == s.ownerId || me.role == 'admin');
      if (!isOwnerOrAdmin && (p.status != 'published' || s.status != 'active')) {
        return null;
      }
      return p;
    } catch (_) {
      return null;
    }
  }

  Future<StoreMock?> getStore(String id) async {
    if (!useMock) {
      try {
        final res = await dio.get('/stores/$id');
        final s = res.data['data'];
        if (s is! Map<String, dynamic>) return null;
        return StoreMock.fromJson(s);
      } catch (_) {
        return null;
      }
    }
    await ensureMocksLoaded();
    await _delay(60);
    try {
      final s = _allStores().firstWhere((st) => st.id == id);
      final me = MockAuth.instance.session.value;
      final isOwnerOrAdmin = me != null && (me.id == s.ownerId || me.role == 'admin');
      if (!isOwnerOrAdmin && s.status != 'active') {
        return null;
      }
      return s;
    } catch (_) {
      return null;
    }
  }

  Future<List<ProductMock>> getStoreProducts(String storeId) async {
    if (!useMock) {
      try {
        final res = await dio.get('/stores/$storeId/products');
        final items = (res.data['data'] as List? ?? []);
        return items.whereType<Map<String, dynamic>>().map(ProductMock.fromJson).toList();
      } catch (_) {
        return [];
      }
    }
    await ensureMocksLoaded();
    await _delay(60);
    try {
      final s = _allStores().firstWhere((st) => st.id == storeId);
      final me = MockAuth.instance.session.value;
      final isOwnerOrAdmin = me != null && (me.id == s.ownerId || me.role == 'admin');
      if (!isOwnerOrAdmin && s.status != 'active') {
        return [];
      }
      return _allProducts().where((p) => p.storeId == storeId && (isOwnerOrAdmin || p.status == 'published')).toList();
    } catch (_) {
      return [];
    }
  }

  // --- Cart multi-toko (scoped per user, persisted dummy, reaktif) ---
  static const _cartPrefix = 'souqna:cart:';
  static const _stockOvKey = 'souqna:stock-overrides';
  static const _voucherOvKey = 'souqna:voucher-used-counts';
  static final ValueNotifier<int> cartCount = ValueNotifier<int>(0);
  static final Map<String, List<CartLine>> _userCarts = {};
  static bool _initialized = false;

  static void _ensureInitialized() {
    if (_initialized) return;
    _initialized = true;
    MockAuth.instance.session.addListener(_onAuthChanged);
    if (useMock) {
      ensureMocksLoaded();
    }
  }

  static void _onAuthChanged() {
    final s = MockAuth.instance.session.value;
    if (!useMock) {
      if (s != null) {
        instance._syncCartCountFromBackend();
      } else {
        cartCount.value = 0;
      }
      return;
    }
    if (s != null) {
      _loadPersistedCart(s.id).then((_) {
        mergeGuestCart(s.id);
      });
    }
    _notifyCart();
  }

  Future<void> _syncCartCountFromBackend() async {
    if (useMock || MockAuth.instance.accessToken == null) return;
    try {
      final res = await dio.get('/cart');
      final total = res.data['data']?['total_items'];
      if (total is num) {
        cartCount.value = total.toInt();
      }
    } catch (_) {}
  }

  static String get _currentCartKey {
    final s = MockAuth.instance.session.value;
    return s != null ? s.id : 'guest';
  }

  static Future<void> _saveCart(String key) async {
    try {
      final sp = await SharedPreferences.getInstance();
      final list = _userCarts[key];
      if (list == null) return;
      final jsonStr = jsonEncode(list.map((c) => {'id': c.id, 'variantId': c.variantId, 'quantity': c.quantity}).toList());
      await sp.setString('$_cartPrefix$key', jsonStr);
    } catch (_) {}
  }

  static Future<void> _loadPersistedCart(String key) async {
    try {
      final sp = await SharedPreferences.getInstance();
      final raw = sp.getString('$_cartPrefix$key');
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is List) {
          _userCarts[key] = decoded.map((item) => CartLine(
            id: item['id']?.toString() ?? 'cart-${DateTime.now().millisecondsSinceEpoch}',
            variantId: item['variantId']?.toString() ?? '',
            quantity: (item['quantity'] is num ? (item['quantity'] as num).toInt() : 1),
          )).where((c) => c.variantId.isNotEmpty).toList();
          _notifyCart();
        }
      }
    } catch (_) {}
  }

  static Future<void> _saveStock() async {
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.setString(_stockOvKey, jsonEncode(_stockOv));
    } catch (_) {}
  }

  static Future<void> _loadPersistedStock() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final raw = sp.getString(_stockOvKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          decoded.forEach((k, v) {
            if (v is num) _stockOv[k] = v.toInt();
          });
        }
      }
    } catch (_) {}
  }

  static Future<void> _saveVoucherOverrides() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final map = <String, int>{};
      for (final v in _vouchersSeed) {
        if (v.usedCount > 0) map[v.code] = v.usedCount;
      }
      await sp.setString(_voucherOvKey, jsonEncode(map));
    } catch (_) {}
  }

  static Future<void> _loadPersistedVouchers() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final raw = sp.getString(_voucherOvKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          decoded.forEach((code, count) {
            final idx = _vouchersSeed.indexWhere((x) => x.code == code);
            if (idx >= 0 && count is num) {
              final cur = _vouchersSeed[idx];
              _vouchersSeed[idx] = VoucherMock(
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

  static List<CartLine> _getCart([String? key]) {
    final k = key ?? _currentCartKey;
    if (!_userCarts.containsKey(k)) {
      if (k == 'user-buyer-1') {
        _userCarts[k] = _initialCartSeed
            .map((c) => CartLine(id: c.id, variantId: c.variantId, quantity: c.quantity))
            .toList();
      } else {
        _userCarts[k] = [];
      }
    }
    return _userCarts[k]!;
  }

  static void _notifyCart() {
    final cart = _getCart();
    cartCount.value = cart.fold<int>(0, (sum, item) => sum + item.quantity);
  }

  static void refreshCartCount() {
    _notifyCart();
  }

  static void mergeGuestCart(String userId) {
    final guestCart = _userCarts['guest'];
    if (guestCart == null || guestCart.isEmpty) return;

    final userCart = _getCart(userId);
    for (final item in guestCart) {
      final r = _resolveVariantStatic(item.variantId);
      final maxStock = r != null ? (_stockOv[r.v.id] ?? r.v.stock) : 999;
      final existingIndex = userCart.indexWhere((c) => c.variantId == item.variantId);
      final prevQty = existingIndex >= 0 ? userCart[existingIndex].quantity : 0;
      final totalQty = prevQty + item.quantity;
      final clampedQty = maxStock > 0 ? (totalQty > maxStock ? maxStock : totalQty) : totalQty;

      if (existingIndex >= 0) {
        userCart[existingIndex].quantity = clampedQty;
      } else {
        userCart.add(CartLine(
          id: 'cart-${DateTime.now().millisecondsSinceEpoch}-${item.variantId}',
          variantId: item.variantId,
          quantity: clampedQty,
        ));
      }
    }
    guestCart.clear();
    _saveCart(userId);
    _saveCart('guest');
    _notifyCart();
  }

  static final Map<String, int> _stockOv = {};
  static int _seq = 2;

  int _stockOf(String variantId, int base) => _stockOv[variantId] ?? base;

  static ({ProductMock p, VariantMock v, StoreMock? s})? _resolveVariantStatic(String variantId) {
    for (final p in _allProductsStatic()) {
      for (final v in p.variants) {
        if (v.id == variantId) {
          StoreMock? s;
          try {
            s = _allStoresStatic().firstWhere((x) => x.id == p.storeId);
          } catch (_) {}
          return (p: p, v: v, s: s);
        }
      }
    }
    return null;
  }

  ({ProductMock p, VariantMock v, StoreMock? s})? _resolve(String variantId) {
    for (final p in _allProducts()) {
      for (final v in p.variants) {
        if (v.id == variantId) {
          StoreMock? s;
          try {
            s = _allStores().firstWhere((x) => x.id == p.storeId);
          } catch (_) {}
          return (p: p, v: v, s: s);
        }
      }
    }
    return null;
  }

  CartDetailed _detail(CartLine c) {
    final r = _resolve(c.variantId);
    if (r == null) {
      return CartDetailed(id: c.id, variantId: c.variantId, quantity: c.quantity,
        productId: '', productName: '(varian dihapus)', storeId: '', storeName: '-',
        variantLabel: c.variantId, unitPrice: 0, stock: 0, blockReason: 'Varian tidak ditemukan.');
    }
    final stock = _stockOf(r.v.id, r.v.stock);
    String? blocked;
    if (r.p.status != 'published') {
      blocked = 'Produk disembunyikan.';
    } else if (r.s == null || r.s!.status != 'active') {
      blocked = 'Toko nonaktif.';
    } else if (!r.v.isActive) {
      blocked = 'Varian nonaktif.';
    } else if (stock <= 0) {
      blocked = 'Stok habis.';
    }
    return CartDetailed(id: c.id, variantId: c.variantId, quantity: c.quantity,
      productId: r.p.id, productName: r.p.name, storeId: r.p.storeId,
      storeName: r.s?.name ?? '-', variantLabel: r.v.label, unitPrice: r.v.price,
      stock: stock, blockReason: blocked);
  }

  Future<List<CartDetailed>> getCartDetailed() async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) {
        cartCount.value = 0;
        return [];
      }
      try {
        final res = await dio.get('/cart');
        final data = res.data['data'] as Map<String, dynamic>? ?? const {};
        final storesRaw = (data['stores'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final out = <CartDetailed>[];
        for (final group in storesRaw) {
          final st = group['store'] is Map<String, dynamic> ? group['store'] as Map<String, dynamic> : const <String, dynamic>{};
          final storeId = (st['id'] ?? group['store_id'] ?? '').toString();
          final storeName = (st['name'] ?? group['store_name'] ?? '-').toString();
          for (final it in (group['items'] as List? ?? const []).whereType<Map<String, dynamic>>()) {
            final qty = it['quantity'] is num ? (it['quantity'] as num).toInt() : 1;
            final price = it['price'] is num ? (it['price'] as num).toInt() : 0;
            final stock = it['stock_quantity'] is num ? (it['stock_quantity'] as num).toInt() : 0;
            String? blocked;
            if (stock <= 0) {
              blocked = 'Stok habis.';
            } else if (qty > stock) {
              blocked = 'Sisa stok $stock.';
            }
            out.add(CartDetailed(
              id: (it['id'] ?? '').toString(),
              variantId: (it['variant_id'] ?? it['product_variant_id'] ?? '').toString(),
              quantity: qty,
              productId: (it['product_id'] ?? '').toString(),
              productName: (it['product_name'] ?? '').toString(),
              storeId: storeId,
              storeName: storeName,
              variantLabel: (it['variant_label'] ?? 'Standar').toString(),
              unitPrice: price,
              stock: stock,
              blockReason: blocked,
            ));
          }
        }
        final totalItems = data['total_items'];
        cartCount.value = totalItems is num ? totalItems.toInt() : out.fold<int>(0, (s, e) => s + e.quantity);
        return out;
      } catch (e) {
        throw _apiError(e, 'Gagal memuat keranjang.');
      }
    }
    await ensureMocksLoaded();
    await _delay(60);
    return _getCart().map(_detail).toList();
  }

  Future<void> addToCart(String variantId, [int qty = 1]) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) {
        throw Exception('Silakan masuk terlebih dahulu untuk menambahkan ke keranjang.');
      }
      try {
        await dio.post('/cart/items', data: {
          'product_variant_id': variantId,
          'quantity': qty,
        });
        await _syncCartCountFromBackend();
        return;
      } catch (e) {
        throw _apiError(e, 'Gagal menambahkan ke keranjang.');
      }
    }
    await ensureMocksLoaded();
    await _delay(30);
    final r = _resolve(variantId);
    if (r == null) throw Exception('Varian tidak ditemukan.');
    if (r.p.status != 'published') throw Exception('Produk disembunyikan.');
    if (r.s == null || r.s!.status != 'active') throw Exception('Toko nonaktif — tidak bisa checkout.');
    if (!r.v.isActive) throw Exception('Varian nonaktif.');
    final stock = _stockOf(r.v.id, r.v.stock);
    if (stock <= 0) throw Exception('Stok habis.');
    final cart = _getCart();
    CartLine? ex;
    try {
      ex = cart.firstWhere((c) => c.variantId == variantId);
    } catch (_) {}
    final want = (ex?.quantity ?? 0) + qty;
    if (want > stock) throw Exception('Sisa stok $stock.');
    if (ex != null) {
      ex.quantity = want;
    } else {
      cart.add(CartLine(id: 'cart-${DateTime.now().millisecondsSinceEpoch}', variantId: variantId, quantity: qty));
    }
    _saveCart(_currentCartKey);
    _notifyCart();
  }

  Future<void> updateCartItemQty(String id, int qty) async {
    if (!useMock) {
      try {
        if (qty <= 0) {
          await dio.delete('/cart/items/$id');
        } else {
          await dio.patch('/cart/items/$id', data: {'quantity': qty});
        }
        await _syncCartCountFromBackend();
        return;
      } catch (e) {
        throw _apiError(e, 'Gagal memperbarui kuantitas.');
      }
    }
    await ensureMocksLoaded();
    await _delay(30);
    final cart = _getCart();
    final i = cart.indexWhere((c) => c.id == id);
    if (i < 0) throw Exception('Item tidak ada di keranjang.');
    if (qty <= 0) {
      cart.removeAt(i);
      _saveCart(_currentCartKey);
      _notifyCart();
      return;
    }
    final r = _resolve(cart[i].variantId);
    if (r != null && qty > _stockOf(r.v.id, r.v.stock)) throw Exception('Sisa stok ${_stockOf(r.v.id, r.v.stock)}.');
    cart[i].quantity = qty;
    _saveCart(_currentCartKey);
    _notifyCart();
  }

  Future<void> removeCartItem(String id) async {
    if (!useMock) {
      try {
        await dio.delete('/cart/items/$id');
        await _syncCartCountFromBackend();
        return;
      } catch (e) {
        throw _apiError(e, 'Gagal menghapus item keranjang.');
      }
    }
    await ensureMocksLoaded();
    await _delay(30);
    final cart = _getCart();
    cart.removeWhere((c) => c.id == id);
    _saveCart(_currentCartKey);
    _notifyCart();
  }

  // --- Voucher (aturan sama dengan web: aktif, expired, min-subtotal) ---
  Future<List<VoucherMock>> getVouchers() async {
    await ensureMocksLoaded();
    await _delay(40);
    return _vouchersSeed;
  }

  static int _round100(num val) => (val / 100).round() * 100;

  /// Kembalikan diskon atau lempar Exception dengan alasan jelas.
  int voucherAmount(String code, int subtotal) {
    VoucherMock? v;
    try {
      v = _vouchersSeed.firstWhere((x) => x.code == code.toUpperCase());
    } catch (_) {}
    if (v == null || !v.isActive) throw Exception('Voucher tidak ditemukan / nonaktif');
    if (v.usageLimit != null && v.usedCount >= v.usageLimit!) {
      throw Exception('Batas kuota penggunaan voucher telah habis');
    }
    final now = DateTime.now().toUtc();
    if (DateTime.parse(v.startsAt).isAfter(now) || DateTime.parse(v.endsAt).isBefore(now)) {
      throw Exception('Voucher kedaluwarsa');
    }
    if (subtotal < v.minimumSubtotal) throw Exception('Min. belanja ${v.minimumSubtotal}');
    if (v.discountType == 'percentage') {
      final raw = (subtotal * v.discountValue) / 100;
      final capped = v.maximumDiscount != null && raw > v.maximumDiscount! ? v.maximumDiscount!.toDouble() : raw;
      return _round100(capped);
    }
    return v.discountValue > subtotal ? subtotal : v.discountValue;
  }

  Future<int> validateVoucher(String code, int subtotal) async {
    await ensureMocksLoaded();
    await _delay(40);
    return voucherAmount(code, subtotal);
  }

  // --- Checkout: hitung server-side (real API / simulasi mock) ---
  Future<CheckoutPreview> validateCheckout({
    required List<CartLine> items,
    required Map<String, FulfillmentMethod> methods,
    required Map<String, String> locations,
    String? voucherCode,
  }) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) {
        throw Exception('Wajib login untuk checkout.');
      }
      try {
        final fulfillmentOptions = <String, String>{};
        methods.forEach((sid, m) {
          fulfillmentOptions[sid] = m == FulfillmentMethod.merchantDelivery ? 'MERCHANT_DELIVERY' : 'PICKUP';
        });
        final code = voucherCode?.trim();
        final res = await dio.post('/checkout/preview', data: {
          if (items.isNotEmpty)
            'items': items
                .map((i) => {'product_variant_id': i.variantId, 'quantity': i.quantity})
                .toList(),
          'fulfillment_options': fulfillmentOptions,
          if (code != null && code.isNotEmpty) 'voucher_code': code,
        });
        final d = res.data['data'] as Map<String, dynamic>;
        final storesRaw = (d['stores'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final perStore = storesRaw.map((ps) {
          final mRaw = (ps['fulfillment_option'] ?? 'PICKUP').toString().toUpperCase();
          return StoreBreakdown(
            storeId: (ps['store_id'] ?? '').toString(),
            storeName: (ps['store_name'] ?? '').toString(),
            subtotal: ps['store_subtotal'] is num ? (ps['store_subtotal'] as num).toInt() : 0,
            discount: ps['discount_amount'] is num ? (ps['discount_amount'] as num).toInt() : 0,
            deliveryFee: ps['delivery_fee'] is num ? (ps['delivery_fee'] as num).toInt() : 0,
            method: mRaw == 'MERCHANT_DELIVERY' ? FulfillmentMethod.merchantDelivery : FulfillmentMethod.pickup,
          );
        }).toList();
        return CheckoutPreview(
          perStore: perStore,
          subtotal: d['subtotal'] is num ? (d['subtotal'] as num).toInt() : 0,
          discountTotal: d['discount_total'] is num ? (d['discount_total'] as num).toInt() : 0,
        );
      } catch (e) {
        throw _apiError(e, 'Gagal menghitung ringkasan checkout.');
      }
    }
    await ensureMocksLoaded();
    final errors = <String>[];
    final lines = items.map(_detail).toList();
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
    for (final sid in byStore.keys) {
      final m = methods[sid];
      StoreMock? st;
      try {
        st = _allStores().firstWhere((x) => x.id == sid);
      } catch (_) {}
      if (m == null) {
        errors.add('Pilih pickup/diantar untuk toko ${st?.name ?? sid}.');
      } else if (m == FulfillmentMethod.merchantDelivery) {
        if (st == null || !st.deliveryAvailable) {
          errors.add('${st?.name ?? sid} tidak melayani pengantaran.');
        } else if ((locations[sid] ?? '').trim().isEmpty) {
          errors.add('Isi lokasi serah terima untuk ${st.name}.');
        }
      }
    }
    final subtotal = lines.fold(0, (s, l) => s + l.lineTotal);
    var discount = 0;
    final code = voucherCode?.trim().toUpperCase();
    if (code != null && code.isNotEmpty) {
      try {
        discount = voucherAmount(code, subtotal);
      } catch (e) {
        errors.add('Voucher: ${e.toString().replaceFirst('Exception: ', '')}');
      }
    }
    if (errors.isNotEmpty) throw Exception(errors.join(' '));

    final sids = byStore.keys.toList();
    var acc = 0;
    final perStore = <StoreBreakdown>[];
    int round100(num val) => (val / 100).round() * 100;

    for (var idx = 0; idx < sids.length; idx++) {
      final sid = sids[idx];
      final ls = byStore[sid]!;
      final st = _allStores().firstWhere((x) => x.id == sid);
      final sub = ls.fold(0, (s, l) => s + l.lineTotal);
      int d;
      if (idx < sids.length - 1) {
        d = subtotal > 0 ? round100(discount * sub / subtotal) : 0;
        acc += d;
      } else {
        d = (discount - acc).clamp(0, discount);
      }
      final fee = methods[sid] == FulfillmentMethod.pickup ? 0 : st.deliveryFee;
      perStore.add(StoreBreakdown(storeId: sid, storeName: st.name, subtotal: sub,
        discount: d, deliveryFee: fee, method: methods[sid]!));
    }
    return CheckoutPreview(perStore: perStore, subtotal: subtotal, discountTotal: discount);
  }

  Future<CheckoutResult> checkout({
    required Map<String, FulfillmentMethod> methods,
    required Map<String, String> locations,
    String? voucherCode,
  }) async {
    if (!useMock) {
      final me = MockAuth.instance.session.value;
      if (me == null || MockAuth.instance.accessToken == null) {
        throw Exception('Wajib login untuk checkout.');
      }
      try {
        final fulfillmentOptions = <String, String>{};
        final handoverLocations = <String, String>{};
        final nonEmptyLocs = <String>[];
        methods.forEach((sid, m) {
          fulfillmentOptions[sid] = m == FulfillmentMethod.merchantDelivery ? 'MERCHANT_DELIVERY' : 'PICKUP';
          final loc = (locations[sid] ?? '').trim();
          if (m == FulfillmentMethod.merchantDelivery && loc.isEmpty) {
            throw Exception('Isi lokasi serah terima untuk pengantaran toko.');
          }
          final resolvedLoc = loc.isNotEmpty
              ? loc
              : (m == FulfillmentMethod.pickup ? 'Ambil di Gerai Toko' : 'Area Kampus UNIDA Gontor');
          handoverLocations[sid] = resolvedLoc;
          if (loc.isNotEmpty) nonEmptyLocs.add(loc);
        });
        final handoverLocation = nonEmptyLocs.isNotEmpty ? nonEmptyLocs.join(' · ') : 'Ambil di Gerai Toko';
        final code = voucherCode?.trim();

        final res = await dio.post('/checkout', data: {
          'fulfillment_options': fulfillmentOptions,
          'handover_location': handoverLocation,
          'handover_locations': handoverLocations,
          if (code != null && code.isNotEmpty) 'voucher_code': code,
        });
        final d = res.data['data'] as Map<String, dynamic>;
        final storesList = await getStores().catchError((_) => <StoreMock>[]);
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

        cartCount.value = 0;
        return CheckoutResult(
          code: (d['checkout_code'] ?? '').toString(),
          orders: placed,
        );
      } catch (e) {
        throw _apiError(e, 'Checkout gagal diproses.');
      }
    }
    await ensureMocksLoaded();
    final me = MockAuth.instance.session.value;
    if (me == null) throw Exception('Wajib login untuk checkout.');

    await _delay(80);
    final cart = _getCart();
    final prev = await validateCheckout(items: List.of(cart), methods: methods,
      locations: locations, voucherCode: voucherCode);
    // Mutasi stok (atomik: hanya setelah validasi lolos).
    for (final ps in prev.perStore) {
      for (final l in cart.where((c) {
        final r = _resolve(c.variantId);
        return r != null && r.p.storeId == ps.storeId;
      })) {
        final r = _resolve(l.variantId)!;
        _stockOv[r.v.id] = _stockOf(r.v.id, r.v.stock) - l.quantity;
      }
    }
    await _saveStock();

    // Increment voucher used_count bila dipakai
    if (voucherCode != null && voucherCode.trim().isNotEmpty) {
      final codeUpper = voucherCode.trim().toUpperCase();
      final vi = _vouchersSeed.indexWhere((x) => x.code == codeUpper);
      if (vi >= 0) {
        final cur = _vouchersSeed[vi];
        _vouchersSeed[vi] = VoucherMock(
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
        await _saveVoucherOverrides();
      }
    }

    _seq++;
    final code = 'SQN-2026-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}';
    final orders = prev.perStore.map((ps) => PlacedOrder(
      id: 'ord-${DateTime.now().millisecondsSinceEpoch}-${ps.storeId}',
      storeId: ps.storeId, storeName: ps.storeName,
      grandTotal: ps.total, method: ps.method)).toList();
    // Simpan order penuh untuk layar Pesanan (M4), termasuk item (untuk M6 review).
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    for (final ps in prev.perStore) {
      final its = <OrderItemMock>[];
      for (final l in cart.where((c) {
        final r = _resolve(c.variantId);
        return r != null && r.p.storeId == ps.storeId;
      })) {
        final r = _resolve(l.variantId)!;
        its.add(OrderItemMock(r.p.name, r.v.label, l.quantity,
            r.v.price * l.quantity,
            id: 'oi-$nowMs-${l.variantId}', productId: r.p.id));
      }
      _orders.add(OrderMock(
        id: 'ord-$nowMs-${ps.storeId}',
        storeId: ps.storeId, storeName: ps.storeName, buyerId: me.id,
        status: 'pending_merchant_confirmation', paymentStatus: 'unpaid',
        method: ps.method, deliveryFee: ps.deliveryFee,
        subtotal: ps.subtotal, discount: ps.discount, items: its,
        history: [const HistoryMock('created', 'pending_merchant_confirmation', 'Checkout dibuat.')],
      ));
    }
    cart.clear();
    await _saveCart(_currentCartKey);
    _notifyCart();
    return CheckoutResult(code: code, orders: orders);
  }

  // --- Orders M4: list/detail + transisi legal + histori (real API / seed extras.json) ---
  Future<List<OrderMock>> getOrders({String? buyerId}) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) return [];
      try {
        final res = await dio.get('/orders');
        final items = (res.data['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        return items.map((o) => _mapOrderFromBackend({'buyer_id': buyerId ?? MockAuth.instance.session.value?.id ?? '', ...o})).toList();
      } catch (e) {
        throw _apiError(e, 'Gagal memuat pesanan.');
      }
    }
    await ensureMocksLoaded();
    await _delay(60);
    var list = _orders.toList();
    if (buyerId != null && buyerId.isNotEmpty) {
      list = list.where((o) => o.buyerId == buyerId).toList();
    }
    list.sort((a, b) => b.id.compareTo(a.id));
    return list;
  }

  Future<List<OrderMock>> getMerchantOrders(String ownerId) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) return [];
      try {
        final res = await dio.get('/merchant/orders');
        final items = (res.data['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final sid = MockAuth.instance.session.value?.storeId ?? '';
        return items
            .map((o) => _mapOrderFromBackend({'store_id': sid, 'store_name': 'Pesanan Toko', ...o}))
            .toList();
      } catch (e) {
        throw _apiError(e, 'Gagal memuat pesanan toko.');
      }
    }
    await ensureMocksLoaded();
    await _delay(60);
    final mine = _allStores().where((s) => s.ownerId == ownerId).map((s) => s.id).toSet();
    return _orders.where((o) => mine.contains(o.storeId)).toList();
  }

  Future<OrderMock?> getOrder(String id) async {
    if (!useMock) {
      try {
        final res = await dio.get('/orders/$id');
        final data = res.data['data'];
        if (data is! Map<String, dynamic>) return null;
        return _mapOrderFromBackend(data);
      } on DioException catch (e) {
        if (e.response?.statusCode == 404) return null;
        throw _apiError(e, 'Gagal memuat detail pesanan.');
      }
    }
    await ensureMocksLoaded();
    await _delay(60);
    try {
      return _orders.firstWhere((o) => o.id == id);
    } catch (_) {
      return null;
    }
  }

  /// Transisi legal saja; [isMerchant] = pemilik toko, else pembeli pemilik.
  Future<OrderMock> transitionOrder(String id, String action, {required bool isMerchant}) async {
    if (!useMock) {
      try {
        switch (action) {
          case 'cancel':
            await dio.post('/orders/$id/cancel');
            break;
          case 'received':
            await dio.post('/orders/$id/confirm-received');
            break;
          case 'accept':
            await dio.post('/merchant/orders/$id/accept');
            break;
          case 'reject':
            await dio.post('/merchant/orders/$id/reject');
            break;
          case 'ready':
            await dio.post('/merchant/orders/$id/ready-for-pickup');
            break;
          case 'out':
            await dio.post('/merchant/orders/$id/out-for-delivery');
            break;
          case 'paid':
            await dio.post('/merchant/orders/$id/mark-paid');
            break;
          default:
            throw Exception('Aksi tidak dikenal.');
        }
        final updated = await getOrder(id);
        if (updated == null) throw Exception('Pesanan tidak ditemukan.');
        return updated;
      } catch (e) {
        throw _apiError(e, 'Gagal memperbarui status pesanan.');
      }
    }
    await ensureMocksLoaded();
    await _delay(50);
    final o = _orders.firstWhere((x) => x.id == id, orElse: () => throw Exception('Pesanan tidak ditemukan.'));
    final from = o.status;
    void needBuyer() {
      if (isMerchant) throw Exception('Hanya pembeli pemilik pesanan.');
    }

    void needMerchant() {
      if (!isMerchant) throw Exception('Hanya merchant pemilik toko.');
    }

    switch (action) {
      case 'cancel':
        needBuyer();
        if (from != 'pending_merchant_confirmation') throw Exception('Batal hanya saat menunggu konfirmasi merchant.');
        o.status = 'cancelled';
        break;
      case 'accept':
        needMerchant();
        if (from != 'pending_merchant_confirmation') throw Exception('Terima hanya saat menunggu konfirmasi.');
        o.status = 'accepted';
        break;
      case 'reject':
        needMerchant();
        if (from != 'pending_merchant_confirmation') throw Exception('Tolak hanya saat menunggu konfirmasi.');
        o.status = 'rejected';
        break;
      case 'ready':
        needMerchant();
        if (from != 'accepted') throw Exception('Siap-ambil hanya dari status accepted.');
        if (o.method != FulfillmentMethod.pickup) throw Exception('Pesanan antar pakai out-for-delivery.');
        o.status = 'ready_for_pickup';
        break;
      case 'out':
        needMerchant();
        if (from != 'accepted') throw Exception('Antar hanya dari status accepted.');
        if (o.method != FulfillmentMethod.merchantDelivery) throw Exception('Pesanan ambil-sendiri pakai ready-for-pickup.');
        o.status = 'out_for_delivery';
        break;
      case 'received':
        needBuyer();
        if (from != 'ready_for_pickup' && from != 'out_for_delivery') {
          throw Exception('Konfirmasi terima hanya setelah barang siap/diantar.');
        }
        o.status = o.paymentStatus == 'paid' ? 'completed' : 'received_by_buyer';
        break;
      case 'paid':
        needMerchant();
        if (o.paymentStatus == 'paid') throw Exception('Sudah lunas.');
        if (from == 'completed' || from == 'rejected' || from == 'cancelled') {
          throw Exception('Pesanan sudah final.');
        }
        o.paymentStatus = 'paid';
        if (from == 'received_by_buyer') o.status = 'completed';
        break;
      default:
        throw Exception('Aksi tidak dikenal.');
    }
    o.history.add(HistoryMock(from, o.status));
    return o;
  }

  // --- Wishlist per user (unique), wajib login ---
  Future<List<ProductMock>> getWishlist(String userId) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) return [];
      try {
        final res = await dio.get('/wishlist');
        final items = (res.data['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        return items
            .map((w) => w['product'])
            .whereType<Map<String, dynamic>>()
            .map(ProductMock.fromJson)
            .toList();
      } catch (e) {
        throw _apiError(e, 'Gagal memuat wishlist.');
      }
    }
    await ensureMocksLoaded();
    await _delay(30);
    final ids = _wishlist[userId] ?? const <String>{};
    return _allProducts().where((p) => ids.contains(p.id)).toList();
  }

  Future<bool> isWishlisted(String userId, String productId) async {
    if (!useMock) {
      if (userId.isEmpty || MockAuth.instance.accessToken == null) return false;
      try {
        final list = await getWishlist(userId);
        return list.any((p) => p.id == productId);
      } catch (_) {
        return false;
      }
    }
    await ensureMocksLoaded();
    await _delay(20);
    return _wishlist[userId]?.contains(productId) ?? false;
  }

  Future<void> addToWishlist(String userId, String productId) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) {
        throw Exception('Wajib login untuk menyimpan wishlist.');
      }
      try {
        await dio.post('/wishlist/$productId');
        return;
      } catch (e) {
        throw _apiError(e, 'Gagal menambahkan wishlist.');
      }
    }
    await ensureMocksLoaded();
    await _delay(40);
    if (userId.isEmpty) throw Exception('Wajib login untuk menyimpan wishlist.');
    ProductMock? p;
    try {
      p = _allProducts().firstWhere((e) => e.id == productId);
    } catch (_) {}
    if (p == null) throw Exception('Produk tidak ditemukan.');
    StoreMock? st;
    try {
      st = _allStores().firstWhere((e) => e.id == p!.storeId);
    } catch (_) {}
    if (p.status != 'published' || st == null || st.status != 'active') {
      throw Exception('Produk tidak tersedia untuk wishlist.');
    }
    final set = _wishlist.putIfAbsent(userId, () => <String>{});
    if (!set.add(productId)) throw Exception('Sudah ada di wishlist.');
  }

  Future<void> removeFromWishlist(String userId, String productId) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) throw Exception('Wajib login.');
      try {
        await dio.delete('/wishlist/$productId');
        return;
      } catch (e) {
        throw _apiError(e, 'Gagal menghapus wishlist.');
      }
    }
    await ensureMocksLoaded();
    await _delay(40);
    if (userId.isEmpty) throw Exception('Wajib login.');
    _wishlist[userId]?.remove(productId);
  }

  // --- Ulasan: hanya order-item completed milik sendiri, 1 per item ---
  Future<List<ReviewMock>> getReviews(String productId) async {
    if (!useMock) {
      try {
        final res = await dio.get('/products/$productId/reviews');
        final items = (res.data['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        return items
            .map((r) => ReviewMock(
                  id: (r['id'] ?? '').toString(),
                  orderItemId: (r['order_item_id'] ?? '').toString(),
                  productId: productId,
                  buyerId: (r['buyer_id'] ?? '').toString(),
                  rating: r['rating'] is num ? (r['rating'] as num).toInt() : 5,
                  text: (r['review_text'] ?? '').toString(),
                  createdAt: (r['created_at'] ?? DateTime.now().toIso8601String()).toString(),
                ))
            .toList();
      } catch (_) {
        return [];
      }
    }
    await ensureMocksLoaded();
    await _delay(40);
    final list = _reviews.where((r) => r.productId == productId).toList();
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  Future<ReviewMock?> getReviewForItem(String orderItemId) async {
    if (!useMock) {
      return _orderItemReviewCache[orderItemId];
    }
    await ensureMocksLoaded();
    await _delay(20);
    try {
      return _reviews.firstWhere((r) => r.orderItemId == orderItemId);
    } catch (_) {
      return null;
    }
  }

  Future<ReviewMock> createReview({
    required String buyerId,
    required String orderItemId,
    required int rating,
    String text = '',
  }) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) {
        throw Exception('Wajib login untuk memberi ulasan.');
      }
      try {
        final res = await dio.post('/order-items/$orderItemId/review', data: {
          'rating': rating,
          if (text.trim().isNotEmpty) 'review_text': text.trim(),
        });
        final r = res.data['data'] as Map<String, dynamic>;
        final review = ReviewMock(
          id: (r['id'] ?? '').toString(),
          orderItemId: orderItemId,
          productId: '',
          buyerId: buyerId,
          rating: r['rating'] is num ? (r['rating'] as num).toInt() : rating,
          text: (r['review_text'] ?? '').toString(),
          createdAt: DateTime.now().toIso8601String(),
        );
        _orderItemReviewCache[orderItemId] = review;
        return review;
      } catch (e) {
        throw _apiError(e, 'Gagal mengirim ulasan.');
      }
    }
    await ensureMocksLoaded();
    await _delay(50);
    if (buyerId.isEmpty) throw Exception('Wajib login untuk memberi ulasan.');
    OrderMock? owner;
    OrderItemMock? item;
    for (final o in _orders) {
      for (final it in o.items) {
        if (it.id == orderItemId) {
          owner = o;
          item = it;
        }
      }
    }
    if (owner == null || item == null) {
      throw Exception('Item pesanan tidak ditemukan.');
    }
    if (owner.buyerId != buyerId) {
      throw Exception('Hanya item milikmu yang bisa diulas.');
    }
    if (owner.status != 'completed') {
      throw Exception('Ulasan hanya untuk pesanan selesai (completed).');
    }
    if (_reviews.any((r) => r.orderItemId == orderItemId)) {
      throw Exception('Sudah memberi ulasan untuk item ini (1 ulasan per item).');
    }
    if (rating < 1 || rating > 5) throw Exception('Rating 1–5.');
    if (text.trim().length > 500) {
      throw Exception('Ulasan maksimal 500 karakter.');
    }
    final r = ReviewMock(
      id: 'r-${DateTime.now().millisecondsSinceEpoch}',
      orderItemId: orderItemId,
      productId: item.productId,
      buyerId: buyerId,
      rating: rating,
      text: text.trim(),
      createdAt: DateTime.now().toIso8601String(),
    );
    _reviews.add(r);
    return r;
  }

  // --- Chat teks per toko (pesan >7 hari disembunyikan, seed dari extras.json) ---
  bool _isParticipant(
      ConversationMock c, String userId, Set<String> storeIds) {
    return c.buyerId == userId || storeIds.contains(c.storeId);
  }

  Future<List<ConversationMock>> getConversations(
      String userId, Set<String> storeIds) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) {
        throw Exception('Wajib login untuk membuka chat.');
      }
      try {
        final res = await dio.get('/conversations');
        final items = (res.data['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        return items.map((c) {
          final buyer = c['buyer'] is Map ? c['buyer'] as Map : const {};
          final store = c['store'] is Map ? c['store'] as Map : const {};
          return ConversationMock(
            id: (c['id'] ?? '').toString(),
            buyerId: (buyer['id'] ?? c['buyer_id'] ?? '').toString(),
            storeId: (store['id'] ?? c['store_id'] ?? '').toString(),
            createdAt: (c['updated_at'] ?? c['created_at'] ?? DateTime.now().toIso8601String()).toString(),
          );
        }).toList();
      } catch (e) {
        throw _apiError(e, 'Gagal memuat obrolan.');
      }
    }
    await ensureMocksLoaded();
    await _delay(30);
    if (userId.isEmpty) throw Exception('Wajib login untuk membuka chat.');
    return _convs
        .where((c) => _isParticipant(c, userId, storeIds))
        .toList();
  }

  Future<ConversationMock> getOrCreateConversation(
      String buyerId, String storeId) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) throw Exception('Wajib login untuk chat.');
      try {
        final res = await dio.post('/conversations', data: {'store_id': storeId});
        final c = res.data['data'] as Map<String, dynamic>;
        final st = c['store'] is Map ? c['store'] as Map : const {};
        return ConversationMock(
          id: (c['id'] ?? '').toString(),
          buyerId: buyerId,
          storeId: (st['id'] ?? storeId).toString(),
          createdAt: DateTime.now().toIso8601String(),
        );
      } catch (e) {
        throw _apiError(e, 'Gagal membuka ruang obrolan.');
      }
    }
    await ensureMocksLoaded();
    await _delay(40);
    if (buyerId.isEmpty) throw Exception('Wajib login untuk chat.');
    final stores = _allStores();
    StoreMock? targetStore;
    for (final s in stores) {
      if (s.id == storeId) {
        targetStore = s;
        break;
      }
    }
    if (targetStore == null) {
      throw Exception('Toko tidak ditemukan.');
    }
    if (targetStore.ownerId == buyerId) {
      throw Exception('Tidak bisa chat toko sendiri.');
    }
    for (final c in _convs) {
      if (c.buyerId == buyerId && c.storeId == storeId) return c;
    }
    final c = ConversationMock(
      id: 'conv-${DateTime.now().millisecondsSinceEpoch}',
      buyerId: buyerId,
      storeId: storeId,
      createdAt: DateTime.now().toIso8601String(),
    );
    _convs.add(c);
    return c;
  }

  Future<ConversationMock> getOrCreateConversationForOrder(
      String storeId, String buyerId, String callerId) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) throw Exception('Wajib login untuk chat.');
      try {
        final res = await dio.post('/conversations', data: {
          'store_id': storeId,
          'buyer_id': buyerId,
        });
        final c = res.data['data'] as Map<String, dynamic>;
        final st = c['store'] is Map ? c['store'] as Map : const {};
        return ConversationMock(
          id: (c['id'] ?? '').toString(),
          buyerId: buyerId,
          storeId: (st['id'] ?? storeId).toString(),
          createdAt: DateTime.now().toIso8601String(),
        );
      } catch (e) {
        throw _apiError(e, 'Gagal membuka obrolan pesanan.');
      }
    }
    await ensureMocksLoaded();
    await _delay(40);
    if (callerId.isEmpty) throw Exception('Wajib login untuk chat.');
    final stores = _allStores();
    StoreMock? targetStore;
    for (final s in stores) {
      if (s.id == storeId) {
        targetStore = s;
        break;
      }
    }
    if (targetStore == null) {
      throw Exception('Toko tidak ditemukan.');
    }
    if (targetStore.ownerId == buyerId) {
      throw Exception('Tidak bisa chat toko sendiri.');
    }
    if (callerId != buyerId && callerId != targetStore.ownerId) {
      throw Exception('Bukan peserta pesanan ini.');
    }
    for (final c in _convs) {
      if (c.buyerId == buyerId && c.storeId == storeId) return c;
    }
    final c = ConversationMock(
      id: 'conv-${DateTime.now().millisecondsSinceEpoch}',
      buyerId: buyerId,
      storeId: storeId,
      createdAt: DateTime.now().toIso8601String(),
    );
    _convs.add(c);
    return c;
  }

  Future<({List<MessageMock> messages, int hidden})> getMessages(
      String convId, String userId, Set<String> storeIds) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) throw Exception('Wajib login.');
      try {
        final res = await dio.get('/conversations/$convId/messages');
        final items = (res.data['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final msgs = items
            .map((m) => MessageMock(
                  id: (m['id'] ?? '').toString(),
                  conversationId: convId,
                  senderId: (m['sender_id'] ?? '').toString(),
                  body: (m['body'] ?? '').toString(),
                  createdAt: (m['created_at'] ?? DateTime.now().toIso8601String()).toString(),
                ))
            .toList();
        return (messages: msgs, hidden: 0);
      } catch (e) {
        throw _apiError(e, 'Gagal memuat pesan.');
      }
    }
    await ensureMocksLoaded();
    await _delay(30);
    if (userId.isEmpty) throw Exception('Wajib login.');
    ConversationMock? conv;
    try {
      conv = _convs.firstWhere((c) => c.id == convId);
    } catch (_) {}
    if (conv == null) throw Exception('Thread tidak ditemukan.');
    if (!_isParticipant(conv, userId, storeIds)) {
      throw Exception('Bukan peserta thread ini.');
    }
    final cutoff = DateTime.now().subtract(const Duration(days: 7));
    final all = _msgs.where((m) => m.conversationId == convId).toList()
      ..sort((a, b) => a.createdAt.compareTo(b.createdAt));
    final visible = all
        .where((m) => DateTime.parse(m.createdAt).isAfter(cutoff))
        .toList();
    return (messages: visible, hidden: all.length - visible.length);
  }

  Future<MessageMock> sendMessage(String convId, String senderId,
      Set<String> storeIds, String body) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) throw Exception('Wajib login.');
      try {
        final res = await dio.post('/conversations/$convId/messages', data: {'body': body.trim()});
        final m = res.data['data'] as Map<String, dynamic>;
        return MessageMock(
          id: (m['id'] ?? '').toString(),
          conversationId: convId,
          senderId: (m['sender_id'] ?? senderId).toString(),
          body: (m['body'] ?? body.trim()).toString(),
          createdAt: (m['created_at'] ?? DateTime.now().toIso8601String()).toString(),
        );
      } catch (e) {
        throw _apiError(e, 'Gagal mengirim pesan.');
      }
    }
    await ensureMocksLoaded();
    await _delay(40);
    if (senderId.isEmpty) throw Exception('Wajib login.');
    ConversationMock? conv;
    try {
      conv = _convs.firstWhere((c) => c.id == convId);
    } catch (_) {}
    if (conv == null) throw Exception('Thread tidak ditemukan.');
    if (!_isParticipant(conv, senderId, storeIds)) {
      throw Exception('Bukan peserta thread ini.');
    }
    final text = body.trim();
    if (text.isEmpty) throw Exception('Pesan tidak boleh kosong.');
    if (text.length > 2000) {
      throw Exception('Pesan maksimal 2000 karakter.');
    }
    final m = MessageMock(
      id: 'm-${DateTime.now().millisecondsSinceEpoch}',
      conversationId: convId,
      senderId: senderId,
      body: text,
      createdAt: DateTime.now().toIso8601String(),
    );
    _msgs.add(m);
    return m;
  }

  static final Map<String, DateTime> _lastReadMap = {};

  void markConversationAsRead(String convId, String userId) {
    if (userId.isEmpty) return;
    if (!useMock && MockAuth.instance.accessToken != null) {
      dio.post('/conversations/$convId/read').catchError((_) => Response(requestOptions: RequestOptions(path: '')));
      return;
    }
    _lastReadMap['$convId:$userId'] = DateTime.now();
  }

  Future<({
    List<ConversationMock> conversations,
    Map<String, StoreMock> stores,
    Map<String, UserMock> users,
    Map<String, MessageMock> lastMessages,
    Map<String, int> unreadCounts,
    int totalUnread,
  })> getChatOverview(String userId, Set<String> storeIds) async {
    if (!useMock) {
      if (userId.isEmpty || MockAuth.instance.accessToken == null) {
        return (
          conversations: <ConversationMock>[],
          stores: <String, StoreMock>{},
          users: <String, UserMock>{},
          lastMessages: <String, MessageMock>{},
          unreadCounts: <String, int>{},
          totalUnread: 0,
        );
      }
      try {
        final res = await dio.get('/conversations');
        final items = (res.data['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final publicStores = await getStores().catchError((_) => <StoreMock>[]);
        final publicStoreById = {for (final s in publicStores) s.id: s};

        final convs = <ConversationMock>[];
        final storesMap = <String, StoreMock>{};
        final usersMap = <String, UserMock>{};
        final lastMsgMap = <String, MessageMock>{};
        final unreadMap = <String, int>{};
        int totalUnread = 0;

        for (final c in items) {
          final cid = (c['id'] ?? '').toString();
          final buyerRaw = c['buyer'] is Map<String, dynamic> ? c['buyer'] as Map<String, dynamic> : const <String, dynamic>{};
          final storeRaw = c['store'] is Map<String, dynamic> ? c['store'] as Map<String, dynamic> : const <String, dynamic>{};
          final buyerId = (buyerRaw['id'] ?? '').toString();
          final storeId = (storeRaw['id'] ?? '').toString();
          final isBuyerView = c['is_buyer_view'] != false;

          convs.add(ConversationMock(
            id: cid,
            buyerId: buyerId,
            storeId: storeId,
            createdAt: (c['updated_at'] ?? DateTime.now().toIso8601String()).toString(),
          ));

          final pubStore = publicStoreById[storeId];
          storesMap[storeId] = StoreMock(
            id: storeId,
            name: (storeRaw['name'] ?? pubStore?.name ?? 'Toko').toString(),
            description: pubStore?.description ?? '',
            pickupLocation: pubStore?.pickupLocation ?? 'Kampus UNIDA',
            deliveryAvailable: pubStore?.deliveryAvailable ?? false,
            deliveryFee: pubStore?.deliveryFee ?? 0,
            status: pubStore?.status ?? 'active',
            ownerId: isBuyerView ? (pubStore?.ownerId ?? '') : userId,
          );

          if (buyerId.isNotEmpty) {
            usersMap[buyerId] = UserMock(
              id: buyerId,
              fullName: (buyerRaw['full_name'] ?? 'Civitas UNIDA').toString(),
              email: '',
              role: 'buyer',
              hasStore: false,
              avatarUrl: buyerRaw['avatar_url']?.toString(),
            );
          }

          final lm = c['latest_message'];
          if (lm is Map<String, dynamic> && (lm['body'] ?? '').toString().isNotEmpty) {
            lastMsgMap[cid] = MessageMock(
              id: (lm['id'] ?? cid).toString(),
              conversationId: cid,
              senderId: (lm['sender_id'] ?? '').toString(),
              body: (lm['body'] ?? '').toString(),
              createdAt: (lm['created_at'] ?? c['updated_at'] ?? DateTime.now().toIso8601String()).toString(),
            );
          }

          final unread = c['unread_count'] is num ? (c['unread_count'] as num).toInt() : 0;
          unreadMap[cid] = unread;
          totalUnread += unread;
        }

        return (
          conversations: convs,
          stores: storesMap,
          users: usersMap,
          lastMessages: lastMsgMap,
          unreadCounts: unreadMap,
          totalUnread: totalUnread,
        );
      } catch (e) {
        throw _apiError(e, 'Gagal memuat ringkasan obrolan.');
      }
    }
    await ensureMocksLoaded();
    await _delay(30);
    if (userId.isEmpty) {
      return (
        conversations: <ConversationMock>[],
        stores: <String, StoreMock>{},
        users: <String, UserMock>{},
        lastMessages: <String, MessageMock>{},
        unreadCounts: <String, int>{},
        totalUnread: 0,
      );
    }
    final convs = await getConversations(userId, storeIds);
    final storesMap = <String, StoreMock>{};
    final usersMap = <String, UserMock>{};
    final lastMsgMap = <String, MessageMock>{};
    final unreadMap = <String, int>{};
    int totalUnread = 0;

    for (final u in _usersSeed) {
      usersMap[u.id] = u;
    }

    final allStoresList = _allStores();
    final cutoff = DateTime.now().subtract(const Duration(days: 7));

    for (final c in convs) {
      for (final s in allStoresList) {
        if (s.id == c.storeId) {
          storesMap[c.storeId] = s;
          break;
        }
      }

      final msgs = _msgs
          .where((m) =>
              m.conversationId == c.id &&
              DateTime.parse(m.createdAt).isAfter(cutoff))
          .toList()
        ..sort((a, b) => a.createdAt.compareTo(b.createdAt));

      if (msgs.isNotEmpty) {
        lastMsgMap[c.id] = msgs.last;
      }

      final lastRead = _lastReadMap['${c.id}:$userId'] ??
          DateTime.fromMillisecondsSinceEpoch(0);
      final unread = msgs
          .where((m) =>
              m.senderId != userId &&
              DateTime.parse(m.createdAt).isAfter(lastRead))
          .length;

      unreadMap[c.id] = unread;
      totalUnread += unread;
    }

    return (
      conversations: convs,
      stores: storesMap,
      users: usersMap,
      lastMessages: lastMsgMap,
      unreadCounts: unreadMap,
      totalUnread: totalUnread,
    );
  }

  // --- Admin Moderasi Toko M7/M14 ---
  Future<List<StoreMock>> getAdminStores() async {
    await ensureMocksLoaded();
    final me = MockAuth.instance.session.value;
    if (me?.role != 'admin') throw Exception('Hanya admin.');
    await _delay(40);
    return _allStores();
  }

  Future<StoreMock> setStoreStatusAdmin(String storeId, String status) async {
    await ensureMocksLoaded();
    final me = MockAuth.instance.session.value;
    if (me?.role != 'admin') throw Exception('Hanya admin.');
    await _delay(50);
    final s = _allStores().firstWhere((x) => x.id == storeId, orElse: () => throw Exception('Toko tidak ditemukan.'));
    final updated = s.copyWith(status: status);
    _storeOv[storeId] = updated;
    return updated;
  }

  // --- Auth & Admin Recovery / User Deletion ---
  Future<UserMock> login(String email, [String password = 'password123']) async {
    if (!useMock) {
      try {
        final res = await dio.post('/auth/login', data: {'email': email.trim(), 'password': password});
        final data = res.data['data'] as Map<String, dynamic>;
        await MockAuth.instance.saveTokens(
          data['access_token'] as String,
          data['refresh_token'] as String?,
        );
        final u = _mapUserPayload(data);
        await MockAuth.instance.setSessionUser(u);
        await _syncCartCountFromBackend();
        return u;
      } catch (e) {
        throw _apiError(e, 'Email atau kata sandi tidak cocok.');
      }
    }
    return MockAuth.instance.loginWithEmail(email, password);
  }

  Future<UserMock> loginAs(String role) async {
    if (!useMock) {
      const presetEmails = {
        'buyer': 'budi@kampus.ac.id',
        'merchant': 'siti@kantin.id',
        'admin': 'admin@souqna.id',
      };
      final email = presetEmails[role] ?? presetEmails['buyer']!;
      return login(email, 'password123');
    }
    return MockAuth.instance.loginAs(role);
  }

  Future<UserMock> register(String name, String email, [String password = 'password123']) async {
    if (!useMock) {
      try {
        final res = await dio.post('/auth/register', data: {
          'full_name': name.trim(),
          'email': email.trim(),
          'password': password,
        });
        final data = res.data['data'] as Map<String, dynamic>;
        await MockAuth.instance.saveTokens(
          data['access_token'] as String,
          data['refresh_token'] as String?,
        );
        final u = _mapUserPayload(data, fallbackName: name.trim());
        await MockAuth.instance.setSessionUser(u);
        await _syncCartCountFromBackend();
        return u;
      } catch (e) {
        throw _apiError(e, 'Pendaftaran akun gagal.');
      }
    }
    return MockAuth.instance.register(name, email, password);
  }

  Future<UserMock?> getMe() async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) return null;
      try {
        final res = await dio.get('/me');
        final data = res.data['data'];
        if (data is! Map<String, dynamic>) return null;
        final u = _mapUserPayload(data);
        await MockAuth.instance.setSessionUser(u);
        return u;
      } catch (_) {
        return null;
      }
    }
    return MockAuth.instance.session.value;
  }

  Future<UserMock> updateMe({
    String? fullName,
    String? phone,
    String? defaultLocation,
    String? avatarUrl,
  }) async {
    if (!useMock) {
      if (MockAuth.instance.accessToken == null) throw Exception('Belum login.');
      try {
        final res = await dio.patch('/me', data: {
          if (fullName != null) 'full_name': fullName.trim(),
          if (phone != null) 'phone': phone.trim(),
          if (defaultLocation != null) 'default_location': defaultLocation.trim(),
          if (avatarUrl != null) 'avatar_url': avatarUrl.trim(),
        });
        final prof = res.data['data'] as Map<String, dynamic>? ?? const {};
        final cur = MockAuth.instance.session.value;
        final updated = (cur ?? const UserMock(id: '', fullName: 'User', email: '', role: 'buyer', hasStore: false)).copyWith(
          fullName: prof['full_name']?.toString() ?? fullName,
          phone: prof['phone']?.toString(),
          defaultLocation: prof['default_location']?.toString(),
          avatarUrl: prof['avatar_url']?.toString(),
        );
        await MockAuth.instance.setSessionUser(updated);
        return updated;
      } catch (e) {
        throw _apiError(e, 'Gagal memperbarui profil.');
      }
    }
    return MockAuth.instance.updateProfile(
      fullName: fullName,
      phone: phone,
      defaultLocation: defaultLocation,
      avatarUrl: avatarUrl,
    );
  }

  Future<void> logout() async {
    if (!useMock) {
      final rt = MockAuth.instance.refreshToken;
      await dio.post('/auth/logout', data: {if (rt != null) 'refresh_token': rt}).catchError(
        (_) => Response(requestOptions: RequestOptions(path: '')),
      );
      cartCount.value = 0;
    }
    await MockAuth.instance.logout();
  }

  Future<UserMock> loginWithGoogle(String idToken) async {
    if (!useMock) {
      final res = await dio.post('/auth/google', data: {'id_token': idToken});
      final data = res.data['data'] as Map<String, dynamic>;
      final userMap = data['user'] as Map<String, dynamic>;
      final profMap = data['profile'] as Map<String, dynamic>?;
      await MockAuth.instance.saveTokens(
        data['access_token'] as String,
        data['refresh_token'] as String?,
      );
      final u = UserMock(
        id: userMap['id'] as String,
        fullName: profMap?['full_name'] as String? ?? 'Civitas Google',
        email: userMap['email'] as String,
        role: (userMap['roles'] as List?)?.contains('ADMIN') == true ? 'admin' : (userMap['has_store'] == true ? 'merchant' : 'buyer'),
        hasStore: userMap['has_store'] == true,
        storeId: userMap['store_id'] as String?,
        avatarUrl: profMap?['avatar_url'] as String?,
      );
      MockAuth.instance.session.value = u;
      return u;
    }
    await _delay(40);
    return MockAuth.instance.loginWithEmail('google.civitas@kampus.ac.id', 'password123');
  }

  Future<Map<String, dynamic>> forgotPassword(String email) async {
    if (!useMock) {
      final res = await dio.post('/auth/forgot-password', data: {'email': email});
      return {'ok': true, 'message': res.data['message'] ?? 'Petunjuk pemulihan kata sandi telah dikirimkan.'};
    }
    await _delay(40);
    return {'ok': true, 'message': 'Jika alamat email terdaftar dalam sistem, tautan pemulihan kata sandi telah disiapkan.'};
  }

  Future<Map<String, dynamic>> resetPassword(String token, String newPassword) async {
    if (!useMock) {
      final res = await dio.post('/auth/reset-password', data: {'token': token, 'new_password': newPassword});
      return {'ok': true, 'message': res.data['message'] ?? 'Kata sandi berhasil diatur ulang.'};
    }
    await _delay(40);
    return {'ok': true, 'message': 'Kata sandi berhasil diatur ulang. Silakan masuk dengan kata sandi baru Anda.'};
  }

  Future<Map<String, dynamic>> deleteAdminUser(String userId) async {
    if (!useMock) {
      final res = await dio.delete('/admin/users/$userId');
      return {'ok': true, 'message': res.data['message'] ?? 'Pengguna berhasil dihapus.'};
    }
    final me = MockAuth.instance.session.value;
    if (me?.role != 'admin') throw Exception('Hanya admin.');
    await _delay(50);
    if (userId == 'user-admin-1') throw Exception('Akun admin tidak dapat dihapus.');
    return {'ok': true, 'message': 'Akun berhasil dinonaktifkan dan dianonimisasi.'};
  }
}
