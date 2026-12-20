import 'package:flutter/foundation.dart';
import '../auth/mock_auth.dart';
import '../models/app_models.dart';
import '../services/cart_service.dart';
import '../services/social_service.dart';

/// State keranjang global ringan (mirror `useCartStore` FE).
class CartState extends ChangeNotifier {
  CartState._();
  static final CartState instance = CartState._();

  final CartService _service = CartService();
  List<CartDetailed> items = const [];
  bool loading = false;

  int get count => CartService.cartCount.value;

  Future<void> refresh() async {
    loading = true;
    notifyListeners();
    try {
      items = await _service.getCartDetailed();
    } catch (_) {
      // Tetap pertahankan state terakhir jika refresh gagal senyap.
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> addItem(String variantId, [int qty = 1]) async {
    await _service.addToCart(variantId, qty);
    notifyListeners();
  }

  Future<void> updateQty(String id, int qty) async {
    await _service.updateCartItemQty(id, qty);
    items = await _service.getCartDetailed();
    notifyListeners();
  }

  Future<void> removeItem(String id) async {
    await _service.removeCartItem(id);
    items = await _service.getCartDetailed();
    notifyListeners();
  }

  void reset() {
    items = const [];
    CartService.cartCount.value = 0;
    notifyListeners();
  }
}

/// State wishlist global ringan (mirror `useWishlistStore` FE).
/// Menghindari query N+1 dari tiap `ProductCard`.
class WishlistState extends ChangeNotifier {
  WishlistState._();
  static final WishlistState instance = WishlistState._();

  final SocialService _social = SocialService();
  final Set<String> _productIds = <String>{};
  bool _loaded = false;

  Set<String> get productIds => Set<String>.unmodifiable(_productIds);

  bool contains(String productId) => _productIds.contains(productId);

  Future<void> refresh({bool force = false}) async {
    final uid = MockAuth.instance.session.value?.id ?? '';
    if (uid.isEmpty) {
      reset();
      return;
    }
    if (_loaded && !force) return;
    try {
      final list = await _social.getWishlist(uid);
      _productIds
        ..clear()
        ..addAll(list.map((p) => p.id));
      _loaded = true;
      notifyListeners();
    } catch (_) {}
  }

  /// Mengembalikan `true` jika produk baru ditambahkan ke wishlist, `false` jika dihapus.
  Future<bool> toggle(String productId) async {
    final uid = MockAuth.instance.session.value?.id ?? '';
    if (uid.isEmpty) {
      throw Exception('Masuk terlebih dahulu untuk menyimpan wishlist.');
    }
    final already = _productIds.contains(productId);
    if (already) {
      await _social.removeFromWishlist(uid, productId);
      _productIds.remove(productId);
      notifyListeners();
      return false;
    } else {
      await _social.addToWishlist(uid, productId);
      _productIds.add(productId);
      notifyListeners();
      return true;
    }
  }

  void reset() {
    _productIds.clear();
    _loaded = false;
    notifyListeners();
  }
}

/// State unread chat global ringan (mirror `useChatStore` FE).
class ChatState extends ChangeNotifier {
  ChatState._();
  static final ChatState instance = ChatState._();

  final SocialService _social = SocialService();
  int totalUnread = 0;

  Future<void> refreshUnread() async {
    final s = MockAuth.instance.session.value;
    if (s == null) {
      if (totalUnread != 0) {
        totalUnread = 0;
        notifyListeners();
      }
      return;
    }
    final storeIds = s.hasStore && s.storeId != null ? <String>{s.storeId!} : <String>{};
    try {
      final ov = await _social.getChatOverview(s.id, storeIds);
      if (totalUnread != ov.totalUnread) {
        totalUnread = ov.totalUnread;
        notifyListeners();
      }
    } catch (_) {}
  }

  void reset() {
    if (totalUnread != 0) {
      totalUnread = 0;
      notifyListeners();
    }
  }
}
