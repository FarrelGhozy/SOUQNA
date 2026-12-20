import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/utils/date_id.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/hero_banner_carousel.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import '../../merchant/screens/become_merchant_screen.dart';
import 'product_detail_screen.dart';
import 'search_screen.dart';

/// Beranda Utama SOUQNA — parity FE `HomePage.tsx`, responsif & simetris di HP/Tablet/Web.
class HomeScreen extends StatefulWidget {
  final ValueChanged<int>? onOpenTab;
  const HomeScreen({super.key, this.onOpenTab});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _api = ApiClient.instance;
  final _searchCtrl = TextEditingController();
  bool _loading = true;
  String? _error;
  List<Category> _cats = const [];
  List<ProductMock> _latest = const [];
  List<ProductMock> _available = const [];
  Map<String, String> _storeMap = const {};

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait<dynamic>([
        _api.getCategories(),
        _api.getProducts(sort: ProductSort.terbaru, limit: 10),
        _api.getProducts(sort: ProductSort.termurah, limit: 10),
        _api.getStores(),
      ]);
      if (!mounted) return;
      final cats = results[0] as List<Category>;
      final lat = results[1] as Paged<ProductMock>;
      final av = results[2] as Paged<ProductMock>;
      final sts = results[3] as List<StoreMock>;
      setState(() {
        _cats = cats;
        _latest = lat.data;
        _available = av.data.where((p) => !p.outOfStock).take(10).toList();
        _storeMap = {for (final s in sts) s.id: s.name};
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openProduct(ProductMock p) {
    unawaited(
      Navigator.of(context).push<void>(
        MaterialPageRoute<void>(builder: (_) => ProductDetailScreen(productId: p.id)),
      ),
    );
  }

  void _openSearch({String? categoryId, String? query, String? title}) {
    unawaited(
      Navigator.of(context).push<void>(
        MaterialPageRoute<void>(
          builder: (_) => Scaffold(
            appBar: AppBar(
              flexibleSpace: AppTheme.topBarFlexibleSpace,
              title: Text(title ?? 'Pencarian SOUQNA'),
            ),
            body: SearchScreen(initialCategoryId: categoryId, initialQuery: query),
          ),
        ),
      ),
    );
  }

  void _openMerchant() {
    final user = MockAuth.instance.session.value;
    if (user == null) {
      widget.onOpenTab?.call(4);
      return;
    }
    if (user.hasStore) {
      unawaited(MockAuth.instance.setSellerMode(true));
      return;
    }
    unawaited(
      Navigator.of(context).push<void>(
        MaterialPageRoute<void>(builder: (_) => const BecomeMerchantScreen()),
      ),
    );
  }

  Widget _buildBenefits() {
    const items = [
      (
        icon: Icons.local_shipping_outlined,
        title: 'Bayar di Tempat (COD)',
        desc: 'Transaksi aman & langsung saat pesanan tiba',
        accent: AppTheme.unidaGold,
        iconBg: AppTheme.unidaGoldSoft,
        iconColor: AppTheme.unidaNavy,
      ),
      (
        icon: Icons.verified_user_outlined,
        title: 'Civitas Terverifikasi',
        desc: 'Penjual mahasiswa, staf, & unit resmi kampus',
        accent: AppTheme.unidaBlue,
        iconBg: AppTheme.infoSoft,
        iconColor: AppTheme.unidaBlue,
      ),
      (
        icon: Icons.storefront_outlined,
        title: 'Bebas Biaya Admin',
        desc: 'Harga transparan tanpa potongan tersembunyi',
        accent: AppTheme.success,
        iconBg: AppTheme.successSoft,
        iconColor: AppTheme.success,
      ),
    ];

    Widget card(({
      IconData icon,
      String title,
      String desc,
      Color accent,
      Color iconBg,
      Color iconColor,
    }) b) {
      return Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: AppTheme.surface,
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          border: Border.all(color: AppTheme.border),
        ),
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Container(
                width: 4,
                decoration: BoxDecoration(
                  color: b.accent,
                  borderRadius: BorderRadius.circular(AppTheme.radiusFull),
                ),
              ),
              const SizedBox(width: 10),
              Container(
                padding: const EdgeInsets.all(9),
                decoration: BoxDecoration(
                  color: b.iconBg,
                  borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                ),
                child: Icon(b.icon, size: 20, color: b.iconColor),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      b.title,
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        color: AppTheme.unidaNavy,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      b.desc,
                      style: const TextStyle(fontSize: 11.5, color: AppTheme.muted, height: 1.3),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    }

    return LayoutBuilder(
      builder: (_, constraints) {
        if (constraints.maxWidth >= 680) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var i = 0; i < items.length; i++) ...[
                Expanded(child: card(items[i])),
                if (i < items.length - 1) const SizedBox(width: 12),
              ],
            ],
          );
        }
        return Column(
          children: [
            for (var i = 0; i < items.length; i++) ...[
              card(items[i]),
              if (i < items.length - 1) const SizedBox(height: 8),
            ],
          ],
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_error != null && !_loading && _latest.isEmpty) {
      return ErrorView(message: _error!, onRetry: _load);
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: ResponsiveContent(
          maxWidth: 1160,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              HeroBannerCarousel(
                onExplore: ({categoryId, title}) =>
                    _openSearch(categoryId: categoryId, title: title),
                onOpenMerchant: _openMerchant,
              ),
              const SizedBox(height: 14),

              // Search Card + Pencarian Cepat
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppTheme.surface,
                  borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                  border: Border.all(color: AppTheme.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _searchCtrl,
                            textInputAction: TextInputAction.search,
                            onSubmitted: (val) => _openSearch(query: val.trim()),
                            decoration: const InputDecoration(
                              hintText: 'Cari makanan kampus, buku, jilid skripsi...',
                              prefixIcon: Icon(Icons.search, color: AppTheme.unidaBlue, size: 20),
                              contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            minimumSize: const Size(68, 46),
                            padding: const EdgeInsets.symmetric(horizontal: 16),
                          ),
                          onPressed: () => _openSearch(query: _searchCtrl.text.trim()),
                          child: const Text('Cari'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        const Text(
                          'Pencarian Cepat:',
                          style: TextStyle(fontSize: 12, color: AppTheme.muted),
                        ),
                        ActionChip(
                          label: const Text('Ayam Geprek'),
                          visualDensity: VisualDensity.compact,
                          onPressed: () => _openSearch(query: 'Ayam', title: 'Ayam Geprek'),
                        ),
                        ActionChip(
                          label: const Text('Jilid Skripsi'),
                          visualDensity: VisualDensity.compact,
                          onPressed: () => _openSearch(query: 'Skripsi', title: 'Jilid Skripsi'),
                        ),
                        ActionChip(
                          label: const Text('Kamus Arab'),
                          visualDensity: VisualDensity.compact,
                          onPressed: () => _openSearch(query: 'Kamus', title: 'Kamus Arab'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // 3 Pilar Keunggulan
              _buildBenefits(),
              const SizedBox(height: 22),

              // Kategori Pilihan
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Wrap(
                      spacing: 8,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        const Text(
                          'Kategori Pilihan',
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w800,
                            color: AppTheme.unidaNavy,
                          ),
                        ),
                        if (_cats.isNotEmpty)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                            decoration: BoxDecoration(
                              color: AppTheme.infoSoft,
                              borderRadius: BorderRadius.circular(AppTheme.radiusFull),
                            ),
                            child: Text(
                              '${_cats.length} Kategori',
                              style: const TextStyle(
                                fontSize: 11,
                                color: AppTheme.unidaBlue,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  TextButton(
                    onPressed: () => widget.onOpenTab?.call(1),
                    child: const Text('Lihat Semua', style: TextStyle(fontWeight: FontWeight.w700)),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              if (_loading)
                const Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    SkeletonBox(width: 110, height: 36, radius: AppTheme.radiusFull),
                    SkeletonBox(width: 130, height: 36, radius: AppTheme.radiusFull),
                    SkeletonBox(width: 100, height: 36, radius: AppTheme.radiusFull),
                  ],
                )
              else
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      for (final c in _cats)
                        Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ActionChip(
                            avatar: const Icon(
                              Icons.category_outlined,
                              size: 16,
                              color: AppTheme.unidaBlue,
                            ),
                            label: Text(c.name),
                            onPressed: () => _openSearch(categoryId: c.id, title: c.name),
                          ),
                        ),
                    ],
                  ),
                ),
              const SizedBox(height: 22),

              // Produk Terbaru & Terpopuler
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Produk Terbaru & Rekomendasi',
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w800,
                            color: AppTheme.unidaNavy,
                          ),
                        ),
                        SizedBox(height: 2),
                        Text(
                          'Rilis terbaru dari merchant civitas kampus',
                          style: TextStyle(fontSize: 12, color: AppTheme.muted),
                        ),
                      ],
                    ),
                  ),
                  TextButton(
                    onPressed: () => _openSearch(title: 'Semua Produk'),
                    child: const Text('Semua', style: TextStyle(fontWeight: FontWeight.w700)),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              if (_loading)
                const ProductGridSkeleton(count: 4)
              else if (_latest.isEmpty)
                const EmptyState(
                  icon: Icons.inventory_2_outlined,
                  title: 'Belum Ada Produk',
                  description: 'Produk yang dipublikasikan merchant akan tampil di sini.',
                )
              else
                AdaptiveProductGrid(
                  products: _latest,
                  storeMap: _storeMap,
                  onTapProduct: _openProduct,
                ),
              const SizedBox(height: 24),

              // Produk Siap Dipesan
              const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Siap Dipesan (Stok Tersedia)',
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      color: AppTheme.unidaNavy,
                    ),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'Bisa langsung diorder hari ini dan diserahterimakan via COD',
                    style: TextStyle(fontSize: 12, color: AppTheme.muted),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              if (_loading)
                const ProductGridSkeleton(count: 4)
              else if (_available.isEmpty)
                const EmptyState(
                  icon: Icons.remove_shopping_cart_outlined,
                  title: 'Stok Sedang Habis',
                  description: 'Semua produk saat ini sedang kehabisan stok.',
                )
              else
                AdaptiveProductGrid(
                  products: _available,
                  storeMap: _storeMap,
                  onTapProduct: _openProduct,
                ),

              const SizedBox(height: 22),
              Center(
                child: Text(
                  'SOUQNA Pasar Kampus UNIDA Gontor · Diperbarui ${formatDateWIB(DateTime.now().toUtc().toIso8601String())} WIB',
                  style: const TextStyle(fontSize: 11, color: AppTheme.muted),
                  textAlign: TextAlign.center,
                ),
              ),
              const SizedBox(height: 18),
            ],
          ),
        ),
      ),
    );
  }
}
