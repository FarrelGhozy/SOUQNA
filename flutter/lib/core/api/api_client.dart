import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' hide Category;
import '../auth/mock_auth.dart';
import '../config/app_config.dart';
import '../mocks/mock_store.dart';
import '../models/app_models.dart';
import '../network/dio_client.dart';
import '../services/admin_service.dart';
import '../services/auth_service.dart';
import '../services/cart_service.dart';
import '../services/catalog_service.dart';
import '../services/checkout_service.dart';
import '../services/merchant_service.dart';
import '../services/orders_service.dart';
import '../services/social_service.dart';
import '../state/app_state.dart';

export '../config/app_config.dart' show AppConfig;
export '../models/app_models.dart';
export '../network/api_exception.dart' show ApiException;
export '../services/social_service.dart' show ChatOverview;

// Alias top-level untuk kompatibilitas mundur (`product_image.dart`, test, dll.).
bool get useMock => AppConfig.useMock;
String get apiBaseUrl => AppConfig.apiBaseUrl;
void setMockMode(bool mock) => AppConfig.setMockMode(mock);

/// Facade API terpusat yang mendelegasikan seluruh pemanggilan ke `core/services/*`.
/// Menjaga kompatibilitas layar eksisting dan pemeriksaan kontrak `scripts/demo-e2e.sh`.
class ApiClient {
  ApiClient({Dio? customDio}) {
    final client = customDio != null ? DioClient(customDio: customDio) : DioClient.instance;
    dio = client.dio;
    _auth = AuthService(client: client);
    _catalog = CatalogService(client: client);
    _cart = CartService(client: client);
    _checkout = CheckoutService(client: client, catalogService: _catalog);
    _orders = OrdersService(client: client);
    _merchant = MerchantService(client: client);
    _social = SocialService(client: client, catalogService: _catalog);
    _admin = AdminService(client: client);
    _ensureInitialized();
  }

  static final ApiClient instance = ApiClient();

  late final Dio dio;
  late final AuthService _auth;
  late final CatalogService _catalog;
  late final CartService _cart;
  late final CheckoutService _checkout;
  late final OrdersService _orders;
  late final MerchantService _merchant;
  late final SocialService _social;
  late final AdminService _admin;

  static ValueNotifier<int> get cartCount => CartService.cartCount;
  static List<UserMock> get seedUsers => MockStore.instance.usersSeed;

  static Future<void> ensureMocksLoaded() => MockStore.instance.ensureLoaded();

  static void refreshCartCount() {
    unawaited(instance._cart.syncCount());
  }

  static bool _initialized = false;

  static void _ensureInitialized() {
    if (_initialized) return;
    _initialized = true;
    DioClient.instance.onAuthExpired = () {
      unawaited(MockAuth.instance.logout());
      CartState.instance.reset();
      WishlistState.instance.reset();
      ChatState.instance.reset();
    };
    MockAuth.instance.session.addListener(_onAuthChanged);
    if (AppConfig.useMock) {
      unawaited(ensureMocksLoaded());
    }
  }

  static void _onAuthChanged() {
    final s = MockAuth.instance.session.value;
    if (s == null) {
      CartService.cartCount.value = 0;
      WishlistState.instance.reset();
      ChatState.instance.reset();
      return;
    }
    unawaited(instance._cart.syncCount());
    unawaited(WishlistState.instance.refresh(force: true));
    unawaited(ChatState.instance.refreshUnread());
  }

  // --- Auth (Better Auth + Mock) ---
  Future<UserMock> login(String email, [String password = 'password123']) =>
      _auth.login(email, password);

  Future<UserMock> loginAs(String role) => _auth.loginAs(role);

  Future<UserMock> register(String name, String email, [String password = 'password123']) =>
      _auth.register(name, email, password);

  Future<void> startGoogleOAuth() => _auth.startGoogleOAuth();

  Future<UserMock?> completeGoogleOAuthCallback(Uri uri) => _auth.completeGoogleOAuthCallback(uri);

  Future<UserMock?> signInWithGoogleNative() => _auth.signInWithGoogleNative();

  Future<UserMock> loginWithGoogle(String idToken) => _auth.loginWithGoogle(idToken);

  Future<UserMock?> getMe() => _auth.getMe();

  Future<UserMock> updateMe({
    String? fullName,
    String? phone,
    String? defaultLocation,
    String? avatarUrl,
  }) =>
      _auth.updateMe(
        fullName: fullName,
        phone: phone,
        defaultLocation: defaultLocation,
        avatarUrl: avatarUrl,
      );

  Future<Map<String, dynamic>> forgotPassword(String email) => _auth.forgotPassword(email);

  Future<Map<String, dynamic>> resetPassword(String token, String newPassword) =>
      _auth.resetPassword(token, newPassword);

  Future<void> changePassword(String currentPassword, String newPassword) =>
      _auth.changePassword(currentPassword, newPassword);

  Future<void> logout() => _auth.logout();

  // --- Catalog ---
  Future<List<Category>> getCategories() => _catalog.getCategories();

  Future<List<StoreMock>> getStores() => _catalog.getStores();

  Future<Paged<ProductMock>> getProducts({
    String? q,
    String? categoryId,
    int? minPrice,
    int? maxPrice,
    ProductSort sort = ProductSort.terbaru,
    int page = 1,
    int limit = 12,
  }) =>
      _catalog.getProducts(
        q: q,
        categoryId: categoryId,
        minPrice: minPrice,
        maxPrice: maxPrice,
        sort: sort,
        page: page,
        limit: limit,
      );

  Future<ProductMock?> getProduct(String id) => _catalog.getProduct(id);

  Future<StoreMock?> getStore(String id) => _catalog.getStore(id);

  Future<List<ProductMock>> getStoreProducts(String storeId) => _catalog.getStoreProducts(storeId);

  // --- Cart ---
  Future<List<CartDetailed>> getCartDetailed() => _cart.getCartDetailed();

  Future<List<CartDetailed>> getCart() => _cart.getCartDetailed();

  Future<void> addToCart(String variantId, [int qty = 1]) => _cart.addToCart(variantId, qty);

  Future<void> updateCartItemQty(String id, int qty) => _cart.updateCartItemQty(id, qty);

  Future<void> removeCartItem(String id) => _cart.removeCartItem(id);

  // --- Checkout & Vouchers ---
  Future<List<VoucherMock>> getVouchers() => _checkout.getVouchers();

  Future<int> validateVoucher(String code, int subtotal) =>
      _checkout.validateVoucher(code, subtotal);

  Future<CheckoutPreview> validateCheckout({
    required List<CartLine> items,
    required Map<String, FulfillmentMethod> methods,
    required Map<String, String> locations,
    String? voucherCode,
  }) =>
      _checkout.validateCheckout(
        items: items,
        methods: methods,
        locations: locations,
        voucherCode: voucherCode,
      );

  Future<CheckoutResult> checkout({
    required Map<String, FulfillmentMethod> methods,
    required Map<String, String> locations,
    String? voucherCode,
    String? buyerNote,
  }) =>
      _checkout.checkout(
        methods: methods,
        locations: locations,
        voucherCode: voucherCode,
        buyerNote: buyerNote,
      );

  // --- Orders ---
  Future<List<OrderMock>> getOrders({String? buyerId}) => _orders.getOrders(buyerId: buyerId);

  Future<List<OrderMock>> getMerchantOrders(String ownerId) => _orders.getMerchantOrders(ownerId);

  Future<OrderMock?> getOrder(String id) => _orders.getOrder(id);

  Future<OrderMock> transitionOrder(String id, String action, {required bool isMerchant}) =>
      _orders.transitionOrder(id, action, isMerchant: isMerchant);

  // --- Merchant ---
  Future<StoreMock?> getMyStore(String ownerId) => _merchant.getMyStore(ownerId);

  Future<StoreMock> createMyStore({
    required String ownerId,
    required String name,
    String description = '',
    String logoUrl = '',
    required String pickupLocation,
    required bool deliveryAvailable,
    required int deliveryFee,
  }) =>
      _merchant.createMyStore(
        ownerId: ownerId,
        name: name,
        description: description,
        logoUrl: logoUrl,
        pickupLocation: pickupLocation,
        deliveryAvailable: deliveryAvailable,
        deliveryFee: deliveryFee,
      );

  Future<StoreMock> updateMyStore({
    required String ownerId,
    String? name,
    String? description,
    String? logoUrl,
    String? pickupLocation,
    bool? deliveryAvailable,
    int? deliveryFee,
  }) =>
      _merchant.updateMyStore(
        ownerId: ownerId,
        name: name,
        description: description,
        logoUrl: logoUrl,
        pickupLocation: pickupLocation,
        deliveryAvailable: deliveryAvailable,
        deliveryFee: deliveryFee,
      );

  Future<List<ProductMock>> getMyProducts(String storeId) => _merchant.getMyProducts(storeId);

  Future<ProductMock> createMyProduct({
    required String storeId,
    required String ownerId,
    required String name,
    required String categoryId,
    String description = '',
    String status = 'draft',
    String imageUrl = '',
    required List<VariantMock> variants,
  }) =>
      _merchant.createMyProduct(
        storeId: storeId,
        ownerId: ownerId,
        name: name,
        categoryId: categoryId,
        description: description,
        status: status,
        imageUrl: imageUrl,
        variants: variants,
      );

  Future<ProductMock> updateMyProduct({
    required String ownerId,
    required String productId,
    String? name,
    String? categoryId,
    String? description,
    String? status,
    String? imageUrl,
  }) =>
      _merchant.updateMyProduct(
        ownerId: ownerId,
        productId: productId,
        name: name,
        categoryId: categoryId,
        description: description,
        status: status,
        imageUrl: imageUrl,
      );

  Future<void> deleteMyProduct({required String ownerId, required String productId}) =>
      _merchant.deleteMyProduct(ownerId: ownerId, productId: productId);

  Future<VariantMock> createMyVariant({
    required String ownerId,
    required String productId,
    required String label,
    required int price,
    required int stock,
    bool isActive = true,
  }) =>
      _merchant.createMyVariant(
        ownerId: ownerId,
        productId: productId,
        label: label,
        price: price,
        stock: stock,
        isActive: isActive,
      );

  Future<VariantMock> updateMyVariant({
    required String ownerId,
    required String variantId,
    String? label,
    int? price,
    int? stock,
    bool? isActive,
  }) =>
      _merchant.updateMyVariant(
        ownerId: ownerId,
        variantId: variantId,
        label: label,
        price: price,
        stock: stock,
        isActive: isActive,
      );

  // --- Wishlist, Reviews & Chat ---
  Future<List<ProductMock>> getWishlist(String userId) => _social.getWishlist(userId);

  Future<bool> isWishlisted(String userId, String productId) =>
      _social.isWishlisted(userId, productId);

  Future<void> addToWishlist(String userId, String productId) =>
      _social.addToWishlist(userId, productId);

  Future<void> removeFromWishlist(String userId, String productId) =>
      _social.removeFromWishlist(userId, productId);

  Future<List<ReviewMock>> getReviews(String productId) => _social.getReviews(productId);

  Future<ReviewMock?> getReviewForItem(String orderItemId) =>
      _social.getReviewForItem(orderItemId);

  Future<ReviewMock> createReview({
    required String buyerId,
    required String orderItemId,
    required int rating,
    String text = '',
  }) =>
      _social.createReview(
        buyerId: buyerId,
        orderItemId: orderItemId,
        rating: rating,
        text: text,
      );

  Future<List<ConversationMock>> getConversations(String userId, Set<String> storeIds) =>
      _social.getConversations(userId, storeIds);

  Future<ConversationMock> getOrCreateConversation(String buyerId, String storeId) =>
      _social.getOrCreateConversation(buyerId, storeId);

  Future<ConversationMock> getOrCreateConversationForOrder(
    String storeId,
    String buyerId,
    String callerId,
  ) =>
      _social.getOrCreateConversationForOrder(storeId, buyerId, callerId);

  Future<({List<MessageMock> messages, int hidden})> getMessages(
    String convId,
    String userId,
    Set<String> storeIds,
  ) =>
      _social.getMessages(convId, userId, storeIds);

  Future<MessageMock> sendMessage(
    String convId,
    String senderId,
    Set<String> storeIds,
    String body,
  ) =>
      _social.sendMessage(convId, senderId, storeIds, body);

  void markConversationAsRead(String convId, String userId) =>
      _social.markConversationAsRead(convId, userId);

  Future<ChatOverview> getChatOverview(String userId, Set<String> storeIds) =>
      _social.getChatOverview(userId, storeIds);

  // --- Admin ---
  Future<List<StoreMock>> getAdminStores() => _admin.getAdminStores();

  Future<StoreMock> setStoreStatusAdmin(String storeId, String status) =>
      _admin.setStoreStatusAdmin(storeId, status);

  Future<Map<String, dynamic>> deleteAdminUser(String userId) => _admin.deleteAdminUser(userId);
}
