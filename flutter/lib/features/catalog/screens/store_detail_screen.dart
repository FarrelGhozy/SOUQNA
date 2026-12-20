import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../chat/widgets/floating_chat_sheet.dart';
import '../../orders/screens/merchant_orders_screen.dart';
import 'product_detail_screen.dart';

/// Profil toko publik & daftar produk dengan layout responsif HP/Tablet/Web.
class StoreDetailScreen extends StatefulWidget {
  final String storeId;
  const StoreDetailScreen({super.key, required this.storeId});

  @override
  State<StoreDetailScreen> createState() => _StoreDetailScreenState();
}

class _StoreDetailScreenState extends State<StoreDetailScreen> {
  final _api = ApiClient.instance;
  bool _loading = true;
  String? _error;
  StoreMock? _store;
  List<ProductMock> _prods = const [];

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final s = await _api.getStore(widget.storeId);
      if (s == null) {
        if (mounted) setState(() => _error = 'Toko tidak ditemukan atau sedang nonaktif.');
        return;
      }
      final ps = await _api.getStoreProducts(s.id);
      if (!mounted) return;
      setState(() {
        _store = s;
        _prods = ps;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: Text(_store?.name ?? 'Detail Toko'),
      ),
      body: _loading
          ? const SingleChildScrollView(
              child: ResponsiveContent(
                maxWidth: 1160,
                child: Column(
                  children: [
                    SkeletonBox(width: double.infinity, height: 140, radius: AppTheme.radiusLg),
                    SizedBox(height: 16),
                    ProductGridSkeleton(count: 4),
                  ],
                ),
              ),
            )
          : _error != null
              ? ErrorView(message: _error!, onRetry: _load)
              : _store == null
                  ? const EmptyState(
                      icon: Icons.storefront_outlined,
                      title: 'Toko Tidak Ditemukan',
                      description: 'Gerai toko mungkin sedang dinonaktifkan.',
                    )
                  : _buildBody(_store!),
    );
  }

  Widget _buildBody(StoreMock s) {
    final off = s.status != 'active';
    final isOwner = MockAuth.instance.session.value?.id == s.ownerId;

    return RefreshIndicator(
      onRefresh: _load,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: ResponsiveContent(
          maxWidth: 1160,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Banner Profil Toko
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [AppTheme.unidaNavy, AppTheme.unidaBlue],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(AppTheme.radiusLg),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 52,
                          height: 52,
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                            border: Border.all(color: AppTheme.unidaGold.withValues(alpha: 0.6)),
                          ),
                          child: const Icon(Icons.storefront, color: AppTheme.unidaGold, size: 28),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                s.name,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 20,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 4),
                              StatusBadge.storeStatus(s.status),
                            ],
                          ),
                        ),
                      ],
                    ),
                    if (s.description.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      Text(
                        s.description,
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.88),
                          fontSize: 13,
                          height: 1.4,
                        ),
                      ),
                    ],
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 12,
                      runSpacing: 6,
                      children: [
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.location_on_outlined,
                                color: AppTheme.unidaGold, size: 15),
                            const SizedBox(width: 4),
                            Text(
                              s.pickupLocation,
                              style: const TextStyle(color: Colors.white, fontSize: 12),
                            ),
                          ],
                        ),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.delivery_dining_outlined,
                                color: AppTheme.unidaGold, size: 15),
                            const SizedBox(width: 4),
                            Text(
                              s.deliveryAvailable
                                  ? 'Bisa Antar (${s.deliveryFee == 0 ? 'Gratis' : formatIDR(s.deliveryFee)})'
                                  : 'Hanya Ambil di Gerai',
                              style: const TextStyle(color: Colors.white, fontSize: 12),
                            ),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      width: double.infinity,
                      child: isOwner
                          ? ElevatedButton.icon(
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppTheme.unidaGold,
                                foregroundColor: AppTheme.unidaNavy,
                              ),
                              icon: const Icon(Icons.dashboard_outlined, size: 18),
                              label: const Text('Ini tokomu — Kelola Pesanan'),
                              onPressed: () => unawaited(
                                Navigator.of(context).push<void>(
                                  MaterialPageRoute<void>(
                                    builder: (_) => MerchantOrdersScreen(ownerId: s.ownerId),
                                  ),
                                ),
                              ),
                            )
                          : ElevatedButton.icon(
                              style: ElevatedButton.styleFrom(
                                backgroundColor: Colors.white,
                                foregroundColor: AppTheme.unidaNavy,
                              ),
                              icon: const Icon(Icons.chat_outlined, size: 18),
                              label: const Text('Chat Toko'),
                              onPressed: () => unawaited(
                                FloatingChatSheet.show(context, storeId: s.id),
                              ),
                            ),
                    ),
                  ],
                ),
              ),
              if (off) ...[
                const SizedBox(height: 12),
                AppAlert.danger(
                  'Toko berstatus ${AppTheme.storeStatusLabel(s.status)} — produk tidak dapat dipesan saat ini.',
                ),
              ],
              const SizedBox(height: 18),
              Text(
                'Produk Toko (${_prods.length})',
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: AppTheme.unidaNavy,
                ),
              ),
              const SizedBox(height: 10),
              if (_prods.isEmpty)
                const EmptyState(
                  icon: Icons.inventory_2_outlined,
                  title: 'Belum Ada Produk Aktif',
                  description: 'Toko ini belum menayangkan produk untuk dijual.',
                )
              else
                AdaptiveProductGrid(
                  products: _prods,
                  storeMap: {s.id: s.name},
                  onTapProduct: (p) => unawaited(
                    Navigator.of(context).push<void>(
                      MaterialPageRoute<void>(
                        builder: (_) => ProductDetailScreen(productId: p.id),
                      ),
                    ),
                  ),
                ),
              const SizedBox(height: 16),
            ],
          ),
        ),
      ),
    );
  }
}
