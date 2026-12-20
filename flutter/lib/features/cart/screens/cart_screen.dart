import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/product_image.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import '../../auth/screens/login_screen.dart';
import '../../catalog/screens/product_detail_screen.dart';
import '../../catalog/screens/store_detail_screen.dart';
import 'checkout_screen.dart';

/// Keranjang belanja multi-toko responsif (1 kolom + bottom bar di HP, 2 kolom di Tablet/Web).
class CartScreen extends StatefulWidget {
  const CartScreen({super.key});

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  final _api = ApiClient.instance;
  bool _loading = true;
  String? _err;
  List<CartDetailed> _lines = const [];

  @override
  void initState() {
    super.initState();
    unawaited(_reload());
  }

  Future<void> _reload() async {
    setState(() {
      _loading = true;
      _err = null;
    });
    try {
      final res = await _api.getCartDetailed();
      if (mounted) setState(() => _lines = res);
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _mutate(Future<void> Function() fn, {String? successMsg}) async {
    setState(() => _err = null);
    try {
      await fn();
      final res = await _api.getCartDetailed();
      if (!mounted) return;
      setState(() => _lines = res);
      if (successMsg != null) AppToast.info(context, successMsg);
    } catch (e) {
      final msg = e.toString().replaceFirst('Exception: ', '');
      if (mounted) {
        setState(() => _err = msg);
        AppToast.error(context, msg);
      }
    }
  }

  Future<void> _confirmRemove(CartDetailed l) async {
    final ok = await showConfirmDialog(
      context,
      title: 'Hapus Item',
      message: 'Hapus "${l.productName} (${l.variantLabel})" dari keranjang?',
      confirmLabel: 'Hapus',
      isDanger: true,
    );
    if (ok) {
      await _mutate(() => _api.removeCartItem(l.id), successMsg: 'Item dihapus dari keranjang.');
    }
  }

  void _proceedCheckout(bool isLoggedIn) {
    if (!isLoggedIn) {
      unawaited(
        Navigator.of(context)
            .push<void>(
              MaterialPageRoute<void>(
                builder: (_) => Scaffold(
                  appBar: AppBar(
                    flexibleSpace: AppTheme.topBarFlexibleSpace,
                    title: const Text('Masuk Akun'),
                  ),
                  body: const LoginScreen(
                    notice: 'Silakan masuk untuk melanjutkan checkout pesanan COD kampus.',
                  ),
                ),
              ),
            )
            .then((_) => _reload()),
      );
      return;
    }
    unawaited(
      Navigator.of(context)
          .push<void>(MaterialPageRoute<void>(builder: (_) => const CheckoutScreen()))
          .then((_) => _reload()),
    );
  }

  Widget _summaryCard({
    required int total,
    required int purchasableCount,
    required int storeCount,
    required bool isLoggedIn,
  }) =>
      Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Ringkasan Belanja',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: AppTheme.unidaNavy,
                ),
              ),
              const Divider(height: 20),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Jumlah Item Siap Pesan', style: TextStyle(fontSize: 13, color: AppTheme.muted)),
                  Text(
                    '$purchasableCount item ($storeCount toko)',
                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Total Sementara', style: TextStyle(fontSize: 13, color: AppTheme.muted)),
                  Text(
                    formatIDR(total),
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: AppTheme.unidaNavy,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              const Text(
                'Ongkir & potongan voucher dihitung di halaman Checkout COD.',
                style: TextStyle(fontSize: 11.5, color: AppTheme.muted),
              ),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: purchasableCount == 0 ? null : () => _proceedCheckout(isLoggedIn),
                child: Text(isLoggedIn ? 'Lanjut Checkout (COD)' : 'Masuk untuk Checkout'),
              ),
            ],
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const SingleChildScrollView(
        child: ResponsiveContent(maxWidth: 1080, child: OrderListSkeleton(count: 3)),
      );
    }
    if (_err != null && _lines.isEmpty) {
      return ErrorView(message: _err!, onRetry: _reload);
    }
    if (_lines.isEmpty) {
      return const EmptyState(
        icon: Icons.remove_shopping_cart_outlined,
        title: 'Keranjang Belanja Kosong',
        description: 'Jelajahi katalog dan pilih produk dari merchant kampus UNIDA.',
      );
    }

    final groups = <String, List<CartDetailed>>{};
    for (final l in _lines) {
      (groups[l.storeId] ??= []).add(l);
    }
    final validLines = _lines.where((l) => l.purchasable).toList();
    final blockedCount = _lines.length - validLines.length;
    final total = validLines.fold<int>(0, (s, l) => s + l.lineTotal);
    final validStoreCount = validLines.map((l) => l.storeId).toSet().length;
    final isLoggedIn = MockAuth.instance.session.value != null;
    final width = MediaQuery.sizeOf(context).width;
    final isExpanded = AppBreakpoints.isExpanded(width);

    final storeList = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_err != null) ...[
          AppAlert.danger(_err!),
          const SizedBox(height: 12),
        ],
        if (!isLoggedIn) ...[
          const AppAlert.info(
            'Anda melihat keranjang sebagai tamu. Masuk akun untuk melanjutkan checkout COD kampus.',
          ),
          const SizedBox(height: 12),
        ],
        if (blockedCount > 0) ...[
          AppAlert.warning(
            '$blockedCount item tidak tersedia (stok habis/toko nonaktif) dan akan dilewati saat checkout.',
          ),
          const SizedBox(height: 12),
        ],
        for (final entry in groups.entries)
          Card(
            margin: const EdgeInsets.only(bottom: 12),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  InkWell(
                    onTap: entry.key.isEmpty
                        ? null
                        : () => unawaited(
                              Navigator.of(context).push<void>(
                                MaterialPageRoute<void>(
                                  builder: (_) => StoreDetailScreen(storeId: entry.key),
                                ),
                              ),
                            ),
                    child: Row(
                      children: [
                        const Icon(Icons.storefront, size: 18, color: AppTheme.unidaBlue),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            entry.value.first.storeName.isEmpty
                                ? '(Toko telah dihapus)'
                                : entry.value.first.storeName,
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 14,
                              color: AppTheme.unidaNavy,
                            ),
                          ),
                        ),
                        if (entry.value.first.deliveryAvailable)
                          const Text(
                            'Bisa Antar',
                            style: TextStyle(
                              fontSize: 11,
                              color: AppTheme.success,
                              fontWeight: FontWeight.w700,
                            ),
                          )
                        else
                          const Text(
                            'Ambil di Gerai',
                            style: TextStyle(fontSize: 11, color: AppTheme.muted),
                          ),
                      ],
                    ),
                  ),
                  const Divider(height: 20),
                  for (final l in entry.value)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          InkWell(
                            onTap: l.productId.isEmpty
                                ? null
                                : () => unawaited(
                                      Navigator.of(context).push<void>(
                                        MaterialPageRoute<void>(
                                          builder: (_) => ProductDetailScreen(productId: l.productId),
                                        ),
                                      ),
                                    ),
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                              child: ProductImage(
                                l.imageUrl,
                                width: 64,
                                height: 64,
                                fit: BoxFit.cover,
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  l.productName,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13.5,
                                    color: AppTheme.unidaText,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${l.variantLabel} · ${formatIDR(l.unitPrice)} (Stok ${l.stock})',
                                  style: const TextStyle(fontSize: 12, color: AppTheme.muted),
                                ),
                                if (l.blockReason != null) ...[
                                  const SizedBox(height: 4),
                                  Text(
                                    l.blockReason!,
                                    style: const TextStyle(
                                      color: AppTheme.danger,
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ],
                                const SizedBox(height: 8),
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Container(
                                      decoration: BoxDecoration(
                                        border: Border.all(color: AppTheme.borderStrong),
                                        borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          IconButton(
                                            constraints:
                                                const BoxConstraints(minWidth: 32, minHeight: 32),
                                            padding: EdgeInsets.zero,
                                            icon: const Icon(Icons.remove, size: 16),
                                            onPressed: () => unawaited(
                                              l.quantity <= 1
                                                  ? _confirmRemove(l)
                                                  : _mutate(
                                                      () => _api.updateCartItemQty(
                                                        l.id,
                                                        l.quantity - 1,
                                                      ),
                                                    ),
                                            ),
                                          ),
                                          SizedBox(
                                            width: 26,
                                            child: Text(
                                              '${l.quantity}',
                                              textAlign: TextAlign.center,
                                              style: const TextStyle(
                                                fontWeight: FontWeight.w800,
                                                fontSize: 13,
                                              ),
                                            ),
                                          ),
                                          IconButton(
                                            constraints:
                                                const BoxConstraints(minWidth: 32, minHeight: 32),
                                            padding: EdgeInsets.zero,
                                            icon: const Icon(Icons.add, size: 16),
                                            onPressed: (!l.purchasable || l.quantity >= l.stock)
                                                ? null
                                                : () => unawaited(
                                                      _mutate(
                                                        () => _api.updateCartItemQty(
                                                          l.id,
                                                          l.quantity + 1,
                                                        ),
                                                      ),
                                                    ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    IconButton(
                                      tooltip: 'Hapus item',
                                      icon: const Icon(
                                        Icons.delete_outline,
                                        color: AppTheme.danger,
                                        size: 20,
                                      ),
                                      onPressed: () => unawaited(_confirmRemove(l)),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  const Divider(height: 20),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Subtotal Toko', style: TextStyle(fontSize: 12, color: AppTheme.muted)),
                      Text(
                        formatIDR(
                          entry.value.where((l) => l.purchasable).fold<int>(0, (s, l) => s + l.lineTotal),
                        ),
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 14,
                          color: AppTheme.unidaNavy,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
      ],
    );

    if (isExpanded) {
      return RefreshIndicator(
        onRefresh: _reload,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          child: ResponsiveContent(
            maxWidth: 1080,
            child: ResponsiveTwoPane(
              primary: storeList,
              secondary: _summaryCard(
                total: total,
                purchasableCount: validLines.length,
                storeCount: validStoreCount,
                isLoggedIn: isLoggedIn,
              ),
              primaryFlex: 7,
              secondaryFlex: 4,
              gap: 20,
            ),
          ),
        ),
      );
    }

    return Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            onRefresh: _reload,
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              child: ResponsiveContent(maxWidth: 640, child: storeList),
            ),
          ),
        ),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: const BoxDecoration(
            color: AppTheme.surface,
            border: Border(top: BorderSide(color: AppTheme.border)),
          ),
          child: SafeArea(
            top: false,
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 640),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Text(
                          'Total Sementara',
                          style: TextStyle(fontSize: 11.5, color: AppTheme.muted),
                        ),
                        Text(
                          formatIDR(total),
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 17,
                            color: AppTheme.unidaNavy,
                          ),
                        ),
                      ],
                    ),
                    ElevatedButton(
                      onPressed:
                          validLines.isEmpty ? null : () => _proceedCheckout(isLoggedIn),
                      child: Text(isLoggedIn ? 'Checkout (COD)' : 'Masuk & Checkout'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
