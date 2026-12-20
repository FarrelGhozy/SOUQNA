import 'package:flutter/foundation.dart';
import '../auth/mock_auth.dart';
import '../config/app_config.dart';
import '../mocks/mock_store.dart';
import '../models/app_models.dart';
import '../network/api_exception.dart';
import '../network/dio_client.dart';
import '../network/token_storage.dart';

class CartService {
  CartService({DioClient? client, MockStore? store})
      : _client = client ?? DioClient.instance,
        _mock = store ?? MockStore.instance;

  final DioClient _client;
  final MockStore _mock;

  static final ValueNotifier<int> cartCount = ValueNotifier<int>(0);

  String get _cartKey => MockAuth.instance.session.value?.id ?? 'guest';

  Future<void> syncCount() async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) {
        cartCount.value = 0;
        return;
      }
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/cart');
        final total = (res.data?['data'] as Map?)?['total_items'];
        if (total is num) cartCount.value = total.toInt();
      } catch (_) {}
      return;
    }
    await _mock.ensureLoaded();
    await _mock.loadPersistedCart(_cartKey);
    final cart = _mock.getCart(_cartKey);
    cartCount.value = cart.fold<int>(0, (sum, item) => sum + item.quantity);
  }

  /// Gabungkan item keranjang tamu lokal ke akun pengguna (mode mock).
  Future<void> mergeGuestCart(String userId) async {
    await _mock.ensureLoaded();
    await _mock.loadPersistedCart('guest');
    await _mock.loadPersistedCart(userId);
    final guestCart = _mock.userCarts['guest'];
    if (guestCart == null || guestCart.isEmpty) {
      await syncCount();
      return;
    }

    final userCart = _mock.getCart(userId);
    for (final item in guestCart) {
      final r = _mock.resolveVariant(item.variantId);
      if (r == null || !r.v.isActive) continue;
      final maxStock = _mock.stockOf(r.v.id, r.v.stock);
      final existingIdx = userCart.indexWhere((c) => c.variantId == item.variantId);
      final prevQty = existingIdx >= 0 ? userCart[existingIdx].quantity : 0;
      final totalQty = prevQty + item.quantity;
      final clampedQty = maxStock > 0 ? (totalQty > maxStock ? maxStock : totalQty) : 0;
      if (clampedQty <= 0) continue;

      if (existingIdx >= 0) {
        userCart[existingIdx].quantity = clampedQty;
      } else {
        userCart.add(
          CartLine(
            id: 'cart-${DateTime.now().millisecondsSinceEpoch}-${item.variantId}',
            variantId: item.variantId,
            quantity: clampedQty,
          ),
        );
      }
    }
    guestCart.clear();
    await _mock.saveCart(userId);
    await _mock.saveCart('guest');
    cartCount.value = userCart.fold<int>(0, (sum, item) => sum + item.quantity);
  }

  /// Gabungkan keranjang tamu lokal ke server saat login/register mode real.
  Future<void> mergeGuestCartToServer() async {
    if (AppConfig.useMock || !TokenStorage.instance.hasToken) return;
    await _mock.loadPersistedCart('guest');
    final guestCart = _mock.userCarts['guest'];
    if (guestCart == null || guestCart.isEmpty) return;

    for (final item in List<CartLine>.from(guestCart)) {
      try {
        await _client.dio.post<Map<String, dynamic>>(
          '/cart/items',
          data: <String, dynamic>{
            'product_variant_id': item.variantId,
            'quantity': item.quantity,
          },
        );
      } catch (_) {
        // Lewati item yang stok/statusnya tidak valid di server.
      }
    }
    guestCart.clear();
    await _mock.saveCart('guest');
  }

  Future<List<CartDetailed>> getCartDetailed() async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) {
        // Di mode real, tamu tetap bisa melihat keranjang lokal sementara.
        await _mock.ensureLoaded();
        await _mock.loadPersistedCart('guest');
        final guestLines = _mock.getCart('guest').map(_mock.detailCartLine).toList();
        cartCount.value = guestLines.fold<int>(0, (s, e) => s + e.quantity);
        return guestLines;
      }
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/cart');
        final data = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        final storesRaw = (data['stores'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final out = <CartDetailed>[];
        for (final group in storesRaw) {
          final st = group['store'] is Map<String, dynamic>
              ? group['store'] as Map<String, dynamic>
              : const <String, dynamic>{};
          final storeId = (st['id'] ?? group['store_id'] ?? '').toString();
          final storeName = (st['name'] ?? group['store_name'] ?? '-').toString();
          final pickupLocation = (st['pickup_location'] ?? '').toString();
          final deliveryAvailable = st['delivery_available'] == true;
          final rawFee = st['delivery_fee'] ?? 0;
          final deliveryFee = rawFee is num ? rawFee.toInt() : 0;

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
            out.add(
              CartDetailed(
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
                imageUrl: (it['image_url'] ?? '').toString(),
                deliveryAvailable: deliveryAvailable,
                deliveryFee: deliveryAvailable ? deliveryFee : 0,
                pickupLocation: pickupLocation,
                blockReason: blocked,
              ),
            );
          }
        }
        final totalItems = data['total_items'];
        cartCount.value =
            totalItems is num ? totalItems.toInt() : out.fold<int>(0, (s, e) => s + e.quantity);
        return out;
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat keranjang.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.loadPersistedCart(_cartKey);
    await _mock.delay(40);
    final lines = _mock.getCart(_cartKey).map(_mock.detailCartLine).toList();
    cartCount.value = lines.fold<int>(0, (s, e) => s + e.quantity);
    return lines;
  }

  Future<void> addToCart(String variantId, [int qty = 1]) async {
    if (qty <= 0) throw const ApiException('Jumlah harus minimal 1.');

    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) {
        throw const ApiException('Silakan masuk terlebih dahulu untuk menambahkan ke keranjang.');
      }
      try {
        await _client.dio.post<Map<String, dynamic>>(
          '/cart/items',
          data: <String, dynamic>{
            'product_variant_id': variantId,
            'quantity': qty,
          },
        );
        await syncCount();
        return;
      } catch (e) {
        throw ApiException.from(e, 'Gagal menambahkan ke keranjang.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.loadPersistedCart(_cartKey);
    await _mock.delay(40);
    final r = _mock.resolveVariant(variantId);
    if (r == null) throw const ApiException('Varian tidak ditemukan.');
    if (r.p.status != 'published') throw const ApiException('Produk tidak tersedia.');
    if (r.s == null || r.s!.status != 'active') throw const ApiException('Toko sedang nonaktif.');
    if (!r.v.isActive) throw const ApiException('Varian ini sedang tidak aktif.');
    final stock = _mock.stockOf(r.v.id, r.v.stock);
    if (stock <= 0) throw const ApiException('Stok varian ini habis.');

    final cart = _mock.getCart(_cartKey);
    final ex = cart.where((c) => c.variantId == variantId).firstOrNull;
    final nextQty = (ex?.quantity ?? 0) + qty;
    if (nextQty > stock) {
      throw ApiException('Jumlah melebihi sisa stok ($stock).');
    }
    if (ex != null) {
      ex.quantity = nextQty;
    } else {
      cart.add(
        CartLine(
          id: 'cart-${DateTime.now().millisecondsSinceEpoch}',
          variantId: variantId,
          quantity: qty,
        ),
      );
    }
    await _mock.saveCart(_cartKey);
    cartCount.value = cart.fold<int>(0, (s, e) => s + e.quantity);
  }

  Future<void> updateCartItemQty(String id, int qty) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) throw const ApiException('Wajib login.');
      try {
        if (qty <= 0) {
          await _client.dio.delete<Map<String, dynamic>>('/cart/items/$id');
        } else {
          await _client.dio.patch<Map<String, dynamic>>(
            '/cart/items/$id',
            data: <String, dynamic>{'quantity': qty},
          );
        }
        await syncCount();
        return;
      } catch (e) {
        throw ApiException.from(e, 'Gagal memperbarui kuantitas item.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.loadPersistedCart(_cartKey);
    await _mock.delay(30);
    final cart = _mock.getCart(_cartKey);
    final idx = cart.indexWhere((c) => c.id == id);
    if (idx < 0) throw const ApiException('Item keranjang tidak ditemukan.');
    if (qty <= 0) {
      cart.removeAt(idx);
    } else {
      final line = cart[idx];
      final r = _mock.resolveVariant(line.variantId);
      final stock = r != null ? _mock.stockOf(r.v.id, r.v.stock) : 0;
      if (qty > stock) throw ApiException('Jumlah melebihi sisa stok ($stock).');
      line.quantity = qty;
    }
    await _mock.saveCart(_cartKey);
    cartCount.value = cart.fold<int>(0, (s, e) => s + e.quantity);
  }

  Future<void> removeCartItem(String id) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) throw const ApiException('Wajib login.');
      try {
        await _client.dio.delete<Map<String, dynamic>>('/cart/items/$id');
        await syncCount();
        return;
      } catch (e) {
        throw ApiException.from(e, 'Gagal menghapus item keranjang.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.loadPersistedCart(_cartKey);
    await _mock.delay(30);
    final cart = _mock.getCart(_cartKey);
    cart.removeWhere((c) => c.id == id);
    await _mock.saveCart(_cartKey);
    cartCount.value = cart.fold<int>(0, (s, e) => s + e.quantity);
  }
}
