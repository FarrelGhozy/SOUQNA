import 'dart:async';
import 'package:app_links/app_links.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../core/api/api_client.dart';
import '../core/auth/mock_auth.dart';
import '../core/state/app_state.dart';
import '../features/auth/screens/login_screen.dart';
import '../features/auth/screens/profile_screen.dart';
import '../features/cart/screens/cart_screen.dart';
import '../features/catalog/screens/category_list_screen.dart';
import '../features/catalog/screens/home_screen.dart';
import '../features/chat/widgets/floating_chat_button.dart';
import '../features/chat/widgets/floating_chat_sheet.dart';
import '../features/merchant/screens/merchant_dashboard_screen.dart';
import '../features/merchant/screens/product_list_screen.dart';
import '../features/merchant/screens/store_profile_screen.dart';
import '../features/orders/screens/merchant_orders_screen.dart';
import '../features/orders/screens/orders_screen.dart';
import '../shared/theme/app_theme.dart';
import '../shared/widgets/app_toast.dart';
import '../shared/widgets/responsive_layout.dart';
import '../shared/widgets/souqna_logo.dart';

/// Navigasi adaptif dua mode (Pembeli & Penjual) — Acuan Biru UNIDA Gontor.
/// - HP (`< 768px`): BottomNavigationBar 5 tab.
/// - Tablet landscape / Web (`>= 768px`): NavigationRail Navy/Gold di sisi kiri.
class BottomNav extends StatefulWidget {
  final bool initialOauthError;
  const BottomNav({super.key, this.initialOauthError = false});

  @override
  State<BottomNav> createState() => _BottomNavState();
}

class _BottomNavState extends State<BottomNav> {
  int _index = 0;
  bool _wasSeller = false;
  final _auth = MockAuth.instance;
  final _api = ApiClient.instance;
  StreamSubscription<Uri>? _deepLinkSub;

  static const _buyerTitles = [
    'SOUQNA — Pasar Kampus',
    'Kategori Produk',
    'Keranjang Belanja',
    'Pesanan Saya',
    'Profil & Pengaturan',
  ];

  static const _sellerTitles = [
    'SOUQNA Seller — Ringkasan',
    'SOUQNA Seller — Kelola Produk',
    'SOUQNA Seller — Pesanan Masuk',
    'SOUQNA Seller — Pengaturan Toko',
    'SOUQNA — Beranda Pasar',
  ];

  static const _needsAuth = [false, false, false, true, true];

  @override
  void initState() {
    super.initState();
    _wasSeller = _sellerMode;
    unawaited(_auth.ensureLoaded());
    unawaited(ChatState.instance.refreshUnread());
    if (!kIsWeb) {
      _listenOAuthDeepLinks();
    }
    if (widget.initialOauthError) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          AppToast.error(context, 'Login dengan Google gagal atau dibatalkan. Silakan coba lagi.');
        }
      });
    }
  }

  void _listenOAuthDeepLinks() {
    final appLinks = AppLinks();
    unawaited(
      appLinks.getInitialLink().then((uri) {
        if (uri != null) unawaited(_handleOAuthUri(uri));
      }, onError: (_) {}),
    );
    _deepLinkSub = appLinks.uriLinkStream.listen(
      (uri) => unawaited(_handleOAuthUri(uri)),
      onError: (_) {},
    );
  }

  Future<void> _handleOAuthUri(Uri uri) async {
    if (uri.scheme != AppConfig.oauthScheme || uri.host != 'auth') return;
    try {
      final user = await _api.completeGoogleOAuthCallback(uri);
      if (!mounted) return;
      if (user != null) {
        await Future.wait<void>([
          CartState.instance.refresh(),
          WishlistState.instance.refresh(force: true),
          ChatState.instance.refreshUnread(),
        ]);
        if (!mounted) return;
        AppToast.success(context, 'Selamat datang, ${user.fullName}!');
        setState(() => _index = 0);
      }
    } catch (e) {
      if (mounted) {
        AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
      }
    }
  }

  @override
  void dispose() {
    unawaited(_deepLinkSub?.cancel());
    super.dispose();
  }

  bool get _sellerMode {
    final s = _auth.session.value;
    return s != null && s.hasStore && _auth.sellerMode.value;
  }

  Future<void> _exitSeller() async {
    await _auth.setSellerMode(false);
    if (!mounted) return;
    setState(() {
      _index = 0;
      _wasSeller = false;
    });
  }

  Future<void> _selectTab(int next, bool seller) async {
    if (seller && next == 4) {
      await _exitSeller();
      return;
    }
    setState(() => _index = next);
  }

  Widget _buildTab(int index, bool isSeller) {
    if (isSeller) {
      final s = _auth.session.value;
      if (s == null) {
        return const LoginScreen(notice: 'Masuk dulu untuk membuka panel toko.');
      }
      return switch (index) {
        0 => const MerchantDashboardScreen(isEmbedded: true),
        1 => ProductListScreen(
            ownerId: s.id,
            storeId: s.storeId ?? '',
            isEmbedded: true,
          ),
        2 => MerchantOrdersScreen(ownerId: s.id, isEmbedded: true),
        3 => StoreProfileScreen(ownerId: s.id, isEmbedded: true),
        _ => HomeScreen(onOpenTab: (t) => _selectTab(t, false)),
      };
    }

    if (_needsAuth[index] && _auth.session.value == null) {
      return LoginScreen(notice: 'Masuk dulu untuk membuka ${_buyerTitles[index]}.');
    }

    return switch (index) {
      0 => HomeScreen(onOpenTab: (t) => _selectTab(t, false)),
      1 => const CategoryListScreen(),
      2 => const CartScreen(),
      3 => const OrdersScreen(),
      4 => const ProfileScreen(),
      _ => HomeScreen(onOpenTab: (t) => _selectTab(t, false)),
    };
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final useRail = AppBreakpoints.useRail(width);

    return ListenableBuilder(
      listenable: Listenable.merge([
        _auth.session,
        _auth.sellerMode,
        ApiClient.cartCount,
        ChatState.instance,
      ]),
      builder: (context, _) {
        final seller = _sellerMode;
        if (seller != _wasSeller) {
          _index = 0;
          _wasSeller = seller;
        }
        if (_index > 4) _index = 0;

        final title = seller ? _sellerTitles[_index] : _buyerTitles[_index];
        final cartCount = ApiClient.cartCount.value;
        final unreadChat = ChatState.instance.totalUnread;

        final bodyWidget = _buildTab(_index, seller);

        return Scaffold(
          appBar: AppBar(
            toolbarHeight: 64,
            centerTitle: false,
            titleSpacing: 16,
            flexibleSpace: AppTheme.topBarFlexibleSpace,
            title: (!seller && _index == 0)
                ? const SouqnaLogo(size: SouqnaLogoSize.md, isDark: true)
                : Text(title, overflow: TextOverflow.ellipsis),
            actions: [
              if (seller)
                Padding(
                  padding: const EdgeInsets.only(right: 12),
                  child: TextButton.icon(
                    style: TextButton.styleFrom(
                      foregroundColor: AppTheme.unidaGold,
                      backgroundColor: Colors.white.withValues(alpha: 0.12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                      ),
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    ),
                    onPressed: _exitSeller,
                    icon: const Icon(Icons.storefront, size: 16, color: AppTheme.unidaGold),
                    label: const Text(
                      'Ke Pembeli',
                      style: TextStyle(
                        color: AppTheme.unidaGold,
                        fontWeight: FontWeight.w700,
                        fontSize: 12,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          body: useRail
              ? Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    NavigationRail(
                      selectedIndex: _index,
                      labelType: NavigationRailLabelType.all,
                      minWidth: 80,
                      onDestinationSelected: (v) => unawaited(_selectTab(v, seller)),
                      destinations: seller
                          ? const [
                              NavigationRailDestination(
                                icon: Icon(Icons.dashboard_outlined),
                                selectedIcon: Icon(Icons.dashboard),
                                label: Text('Ringkasan'),
                              ),
                              NavigationRailDestination(
                                icon: Icon(Icons.inventory_2_outlined),
                                selectedIcon: Icon(Icons.inventory_2),
                                label: Text('Produk'),
                              ),
                              NavigationRailDestination(
                                icon: Icon(Icons.receipt_long_outlined),
                                selectedIcon: Icon(Icons.receipt_long),
                                label: Text('Pesanan'),
                              ),
                              NavigationRailDestination(
                                icon: Icon(Icons.settings_outlined),
                                selectedIcon: Icon(Icons.settings),
                                label: Text('Toko'),
                              ),
                              NavigationRailDestination(
                                icon: Icon(Icons.storefront_outlined),
                                selectedIcon: Icon(Icons.storefront),
                                label: Text('Pasar'),
                              ),
                            ]
                          : [
                              const NavigationRailDestination(
                                icon: Icon(Icons.home_outlined),
                                selectedIcon: Icon(Icons.home),
                                label: Text('Beranda'),
                              ),
                              const NavigationRailDestination(
                                icon: Icon(Icons.category_outlined),
                                selectedIcon: Icon(Icons.category),
                                label: Text('Kategori'),
                              ),
                              NavigationRailDestination(
                                icon: Badge.count(
                                  count: cartCount,
                                  isLabelVisible: cartCount > 0,
                                  backgroundColor: AppTheme.unidaGold,
                                  textColor: AppTheme.unidaNavy,
                                  child: const Icon(Icons.shopping_cart_outlined),
                                ),
                                selectedIcon: Badge.count(
                                  count: cartCount,
                                  isLabelVisible: cartCount > 0,
                                  backgroundColor: AppTheme.unidaGold,
                                  textColor: AppTheme.unidaNavy,
                                  child: const Icon(Icons.shopping_cart),
                                ),
                                label: const Text('Keranjang'),
                              ),
                              const NavigationRailDestination(
                                icon: Icon(Icons.receipt_outlined),
                                selectedIcon: Icon(Icons.receipt),
                                label: Text('Pesanan'),
                              ),
                              const NavigationRailDestination(
                                icon: Icon(Icons.person_outline),
                                selectedIcon: Icon(Icons.person),
                                label: Text('Akun'),
                              ),
                            ],
                    ),
                    const VerticalDivider(width: 1, color: AppTheme.border),
                    Expanded(child: bodyWidget),
                  ],
                )
              : bodyWidget,
          floatingActionButton: _auth.session.value == null
              ? null
              : FloatingChatButton(
                  unreadCount: unreadChat,
                  onTap: () => unawaited(
                    FloatingChatSheet.show(context).then((_) => ChatState.instance.refreshUnread()),
                  ),
                ),
          floatingActionButtonLocation: FloatingActionButtonLocation.endFloat,
          bottomNavigationBar: useRail
              ? null
              : BottomNavigationBar(
                  currentIndex: _index,
                  type: BottomNavigationBarType.fixed,
                  selectedItemColor: AppTheme.unidaGold,
                  unselectedItemColor: Colors.white70,
                  backgroundColor: AppTheme.unidaNavy,
                  onTap: (v) => unawaited(_selectTab(v, seller)),
                  items: seller
                      ? const [
                          BottomNavigationBarItem(
                            icon: Icon(Icons.dashboard_outlined),
                            activeIcon: Icon(Icons.dashboard),
                            label: 'Ringkasan',
                          ),
                          BottomNavigationBarItem(
                            icon: Icon(Icons.inventory_2_outlined),
                            activeIcon: Icon(Icons.inventory_2),
                            label: 'Produk',
                          ),
                          BottomNavigationBarItem(
                            icon: Icon(Icons.receipt_long_outlined),
                            activeIcon: Icon(Icons.receipt_long),
                            label: 'Pesanan',
                          ),
                          BottomNavigationBarItem(
                            icon: Icon(Icons.settings_outlined),
                            activeIcon: Icon(Icons.settings),
                            label: 'Toko',
                          ),
                          BottomNavigationBarItem(
                            icon: Icon(Icons.storefront_outlined),
                            activeIcon: Icon(Icons.storefront),
                            label: 'Pasar',
                          ),
                        ]
                      : [
                          const BottomNavigationBarItem(
                            icon: Icon(Icons.home_outlined),
                            activeIcon: Icon(Icons.home),
                            label: 'Beranda',
                          ),
                          const BottomNavigationBarItem(
                            icon: Icon(Icons.category_outlined),
                            activeIcon: Icon(Icons.category),
                            label: 'Kategori',
                          ),
                          BottomNavigationBarItem(
                            icon: Badge.count(
                              count: cartCount,
                              isLabelVisible: cartCount > 0,
                              backgroundColor: AppTheme.unidaGold,
                              textColor: AppTheme.unidaNavy,
                              child: const Icon(Icons.shopping_cart_outlined),
                            ),
                            activeIcon: Badge.count(
                              count: cartCount,
                              isLabelVisible: cartCount > 0,
                              backgroundColor: AppTheme.unidaGold,
                              textColor: AppTheme.unidaNavy,
                              child: const Icon(Icons.shopping_cart),
                            ),
                            label: 'Keranjang',
                          ),
                          const BottomNavigationBarItem(
                            icon: Icon(Icons.receipt_outlined),
                            activeIcon: Icon(Icons.receipt),
                            label: 'Pesanan',
                          ),
                          const BottomNavigationBarItem(
                            icon: Icon(Icons.person_outline),
                            activeIcon: Icon(Icons.person),
                            label: 'Akun',
                          ),
                        ],
                ),
        );
      },
    );
  }
}
