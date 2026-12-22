import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/utils/date_id.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../catalog/screens/store_detail_screen.dart';
import '../../orders/screens/merchant_orders_screen.dart';
import '../../orders/screens/order_detail_screen.dart';
import 'product_form_screen.dart';
import 'product_list_screen.dart';
import 'store_profile_screen.dart';

/// Dashboard Merchant — parity `MerchantDashboardPage.tsx` (pendapatan terverifikasi = `completed + paid`).
/// Responsif: KPI 2×2 di HP, 4 kolom sejajar sama tinggi di Tablet/Web `>= 720px`.
class MerchantDashboardScreen extends StatefulWidget {
  final bool isEmbedded;
  const MerchantDashboardScreen({super.key, this.isEmbedded = false});

  @override
  State<MerchantDashboardScreen> createState() => _MerchantDashboardScreenState();
}

class _MerchantDashboardScreenState extends State<MerchantDashboardScreen> {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  bool _loading = true;
  String? _err;
  StoreMock? _store;
  List<ProductMock> _products = const [];
  List<OrderMock> _orders = const [];

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    final s = _auth.session.value;
    if (s == null) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    setState(() {
      _loading = true;
      _err = null;
    });
    try {
      final st = await _api.getMyStore(s.id);
      if (st == null) {
        if (mounted) setState(() => _store = null);
        return;
      }
      final results = await Future.wait<dynamic>([
        _api.getMyProducts(st.id),
        _api.getMerchantOrders(s.id),
      ]);
      if (!mounted) return;
      setState(() {
        _store = st;
        _products = results[0] as List<ProductMock>;
        _orders = results[1] as List<OrderMock>;
      });
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Widget _buildBody(BuildContext context, UserMock? s) {
    if (_loading) {
      return const SingleChildScrollView(
        child: ResponsiveContent(
          maxWidth: 1080,
          child: Column(
            children: [
              SkeletonBox(width: double.infinity, height: 130, radius: AppTheme.radiusLg),
              SizedBox(height: 16),
              OrderListSkeleton(count: 2),
            ],
          ),
        ),
      );
    }
    if (_err != null) return ErrorView(message: _err!, onRetry: _load);
    if (_store == null) {
      return const EmptyState(
        icon: Icons.storefront_outlined,
        title: 'Belum Memiliki Toko',
        description: 'Daftarkan gerai tokomu terlebih dahulu dari halaman Profil.',
      );
    }

    final store = _store!;
    final pendingCount =
        _orders.where((o) => o.status == 'pending_merchant_confirmation').length;
    final publishedCount = _products.where((p) => p.status == 'published').length;
    // Satu definisi pendapatan kanonik (parity FE/BE): completed + paid.
    final verifiedRevenue = _orders
        .where((o) => o.status == 'completed' && o.paymentStatus == 'paid')
        .fold<int>(0, (sum, o) => sum + o.grandTotal);
    final recentOrders = _orders.take(5).toList();

    final kpis = [
      (
        label: 'Menunggu Konfirmasi',
        value: '$pendingCount',
        sub: 'Perlu diproses',
        accent: AppTheme.warning,
        icon: Icons.notifications_active_outlined,
      ),
      (
        label: 'Produk Tayang',
        value: '$publishedCount / ${_products.length}',
        sub: 'Katalog aktif',
        accent: AppTheme.unidaBlue,
        icon: Icons.inventory_2_outlined,
      ),
      (
        label: 'Pendapatan Terverifikasi',
        value: formatIDR(verifiedRevenue),
        sub: 'Selesai & lunas COD',
        accent: AppTheme.success,
        icon: Icons.payments_outlined,
      ),
      (
        label: 'Total Pesanan',
        value: '${_orders.length}',
        sub: 'Sepanjang waktu',
        accent: AppTheme.unidaGold,
        icon: Icons.receipt_long_outlined,
      ),
    ];

    return RefreshIndicator(
      onRefresh: _load,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: ResponsiveContent(
          maxWidth: 1080,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Banner Toko
              Container(
                padding: const EdgeInsets.all(18),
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
                        const Icon(Icons.storefront, color: AppTheme.unidaGold, size: 28),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                store.name,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 19,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '${store.pickupLocation} · ${store.deliveryAvailable ? 'Antar ${store.deliveryFee == 0 ? 'Gratis' : formatIDR(store.deliveryFee)}' : 'Ambil di gerai'}',
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.86),
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                        ),
                        StatusBadge.storeStatus(store.status),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppTheme.unidaGold,
                            foregroundColor: AppTheme.unidaNavy,
                            minimumSize: const Size(0, 38),
                          ),
                          onPressed: () => unawaited(
                            Navigator.of(context)
                                .push<void>(
                                  MaterialPageRoute<void>(
                                    builder: (_) =>
                                        ProductFormScreen(ownerId: s!.id, storeId: store.id),
                                  ),
                                )
                                .then((_) => _load()),
                          ),
                          icon: const Icon(Icons.add, size: 17),
                          label: const Text('Tambah Produk', style: TextStyle(fontSize: 12.5)),
                        ),
                        OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: Colors.white,
                            side: BorderSide(color: Colors.white.withValues(alpha: 0.5)),
                            minimumSize: const Size(0, 38),
                          ),
                          onPressed: () => unawaited(
                            Navigator.of(context).push<void>(
                              MaterialPageRoute<void>(
                                builder: (_) => StoreDetailScreen(storeId: store.id),
                              ),
                            ),
                          ),
                          icon: const Icon(Icons.open_in_new, size: 15),
                          label: const Text('Lihat Toko Publik', style: TextStyle(fontSize: 12.5)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),

              // KPI Grid Adaptif (2×2 mobile, 4 sejajar tablet/web)
              const Text(
                'Ringkasan Performa Toko',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: AppTheme.unidaNavy,
                ),
              ),
              const SizedBox(height: 10),
              LayoutBuilder(
                builder: (_, constraints) {
                  final cols = constraints.maxWidth >= 720 ? 4 : 2;
                  return GridView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: kpis.length,
                    gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: cols,
                      crossAxisSpacing: 10,
                      mainAxisSpacing: 10,
                      mainAxisExtent: 108,
                    ),
                    itemBuilder: (_, idx) {
                      final k = kpis[idx];
                      return Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppTheme.surface,
                          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                          border: Border.all(color: AppTheme.border),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    k.label,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w600,
                                      color: AppTheme.muted,
                                    ),
                                  ),
                                ),
                                Icon(k.icon, size: 17, color: k.accent),
                              ],
                            ),
                            Text(
                              k.value,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w800,
                                color: k.accent == AppTheme.success
                                    ? AppTheme.success
                                    : AppTheme.unidaNavy,
                              ),
                            ),
                            Text(
                              k.sub,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 11, color: AppTheme.muted),
                            ),
                          ],
                        ),
                      );
                    },
                  );
                },
              ),
              const SizedBox(height: 20),

              // Pesanan Masuk Terbaru
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Text(
                            'Pesanan Masuk Terbaru',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                              color: AppTheme.unidaNavy,
                            ),
                          ),
                          TextButton(
                            onPressed: () => unawaited(
                              Navigator.of(context)
                                  .push<void>(
                                    MaterialPageRoute<void>(
                                      builder: (_) => MerchantOrdersScreen(ownerId: s!.id),
                                    ),
                                  )
                                  .then((_) => _load()),
                            ),
                            child: Text('Semua (${_orders.length})'),
                          ),
                        ],
                      ),
                      const Divider(height: 16),
                      if (recentOrders.isEmpty)
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 16),
                          child: Text(
                            'Belum ada pesanan masuk untuk tokomu.',
                            textAlign: TextAlign.center,
                            style: TextStyle(fontSize: 13, color: AppTheme.muted),
                          ),
                        )
                      else
                        for (var i = 0; i < recentOrders.length; i++) ...[
                          ListTile(
                            contentPadding: EdgeInsets.zero,
                            title: Text(
                              '${(recentOrders[i].buyerName != null && recentOrders[i].buyerName!.isNotEmpty) ? recentOrders[i].buyerName! : 'Pembeli SOUQNA'} · ${formatIDR(recentOrders[i].grandTotal)}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 13.5,
                                color: AppTheme.unidaNavy,
                              ),
                            ),
                            subtitle: Padding(
                              padding: const EdgeInsets.only(top: 4),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Wrap(
                                    spacing: 6,
                                    runSpacing: 4,
                                    crossAxisAlignment: WrapCrossAlignment.center,
                                    children: [
                                      StatusBadge.orderStatus(recentOrders[i].status),
                                      if (recentOrders[i].buyerPhone != null &&
                                          recentOrders[i].buyerPhone!.isNotEmpty)
                                        Text(
                                          recentOrders[i].buyerPhone!,
                                          style: const TextStyle(
                                            fontSize: 11.5,
                                            color: AppTheme.unidaBlue,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                    ],
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    recentOrders[i].createdAt.isNotEmpty
                                        ? '${formatDateWIB(recentOrders[i].createdAt)} · No. ${recentOrders[i].id}'
                                        : 'No. ${recentOrders[i].id}',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontSize: 11, color: AppTheme.muted),
                                  ),
                                ],
                              ),
                            ),
                            trailing: const Icon(Icons.chevron_right, color: AppTheme.muted),
                            onTap: () => unawaited(
                              Navigator.of(context)
                                  .push<void>(
                                    MaterialPageRoute<void>(
                                      builder: (_) => OrderDetailScreen(
                                        orderId: recentOrders[i].id,
                                        isMerchant: true,
                                      ),
                                    ),
                                  )
                                  .then((_) => _load()),
                            ),
                          ),
                          if (i < recentOrders.length - 1) const Divider(height: 1),
                        ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),

              // Pintasan Operasional
              const Text(
                'Kelola Operasional',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: AppTheme.unidaNavy,
                ),
              ),
              const SizedBox(height: 10),
              Card(
                child: Column(
                  children: [
                    ListTile(
                      leading: const Icon(Icons.inventory_2_outlined, color: AppTheme.unidaBlue),
                      title: const Text('Katalog Produk Toko',
                          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                      subtitle: const Text('Tambah, edit varian, ubah stok, & kelola tayang',
                          style: TextStyle(fontSize: 12, color: AppTheme.muted)),
                      trailing: const Icon(Icons.chevron_right, color: AppTheme.muted),
                      onTap: () => unawaited(
                        Navigator.of(context)
                            .push<void>(
                              MaterialPageRoute<void>(
                                builder: (_) =>
                                    ProductListScreen(ownerId: s!.id, storeId: store.id),
                              ),
                            )
                            .then((_) => _load()),
                      ),
                    ),
                    const Divider(height: 1, indent: 56),
                    ListTile(
                      leading: const Icon(Icons.receipt_long_outlined, color: AppTheme.unidaBlue),
                      title: const Text('Pesanan Masuk COD',
                          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                      subtitle: const Text('Konfirmasi pesanan, antar, & tandai lunas COD',
                          style: TextStyle(fontSize: 12, color: AppTheme.muted)),
                      trailing: pendingCount > 0
                          ? StatusBadge(
                              label: '$pendingCount Baru',
                              backgroundColor: AppTheme.warningSoft,
                              textColor: AppTheme.warning,
                            )
                          : const Icon(Icons.chevron_right, color: AppTheme.muted),
                      onTap: () => unawaited(
                        Navigator.of(context)
                            .push<void>(
                              MaterialPageRoute<void>(
                                builder: (_) => MerchantOrdersScreen(ownerId: s!.id),
                              ),
                            )
                            .then((_) => _load()),
                      ),
                    ),
                    const Divider(height: 1, indent: 56),
                    ListTile(
                      leading: const Icon(Icons.settings_outlined, color: AppTheme.unidaBlue),
                      title: const Text('Pengaturan & Profil Toko',
                          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                      subtitle: const Text('Ubah deskripsi, lokasi pickup, & ongkos kirim',
                          style: TextStyle(fontSize: 12, color: AppTheme.muted)),
                      trailing: const Icon(Icons.chevron_right, color: AppTheme.muted),
                      onTap: () => unawaited(
                        Navigator.of(context)
                            .push<void>(
                              MaterialPageRoute<void>(
                                builder: (_) => StoreProfileScreen(ownerId: s!.id),
                              ),
                            )
                            .then((_) => _load()),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = _auth.session.value;
    final body = _buildBody(context, s);
    if (widget.isEmbedded) return body;

    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Dashboard Merchant'),
        actions: [
          TextButton.icon(
            onPressed: () async {
              await _auth.setSellerMode(false);
              if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
            },
            icon: const Icon(Icons.storefront, color: Colors.white, size: 16),
            label: const Text('Ke Pembeli', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
      body: body,
    );
  }
}
