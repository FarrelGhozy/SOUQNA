import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/state/app_state.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/product_image.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../catalog/screens/product_detail_screen.dart';

/// Wishlist produk pengguna dengan layout grid responsif HP/Tablet/Web.
class WishlistScreen extends StatefulWidget {
  const WishlistScreen({super.key});

  @override
  State<WishlistScreen> createState() => _WishlistScreenState();
}

class _WishlistScreenState extends State<WishlistScreen> {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  bool _loading = true;
  String? _err;
  List<ProductMock> _items = const [];

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    final uid = _auth.session.value?.id ?? '';
    if (uid.isEmpty) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    setState(() {
      _loading = true;
      _err = null;
    });
    try {
      final list = await _api.getWishlist(uid);
      if (mounted) setState(() => _items = list);
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final uid = _auth.session.value?.id ?? '';
    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: Text('Wishlist (${_items.length})'),
      ),
      body: _loading
          ? const SingleChildScrollView(
              child: ResponsiveContent(maxWidth: 960, child: OrderListSkeleton(count: 3)),
            )
          : uid.isEmpty
              ? const EmptyState(
                  icon: Icons.favorite_border,
                  title: 'Belum Masuk Akun',
                  description: 'Masuk terlebih dahulu untuk melihat daftar wishlist Anda.',
                )
              : _err != null
                  ? ErrorView(message: _err!, onRetry: _load)
                  : _items.isEmpty
                      ? const EmptyState(
                          icon: Icons.favorite_border,
                          title: 'Wishlist Masih Kosong',
                          description: 'Tekan ikon hati pada produk favorit Anda untuk menyimpannya.',
                        )
                      : RefreshIndicator(
                          onRefresh: _load,
                          child: SingleChildScrollView(
                            physics: const AlwaysScrollableScrollPhysics(),
                            child: ResponsiveContent(
                              maxWidth: 960,
                              child: LayoutBuilder(
                                builder: (_, constraints) {
                                  final cols = constraints.maxWidth >= 700 ? 2 : 1;
                                  return GridView.builder(
                                    shrinkWrap: true,
                                    physics: const NeverScrollableScrollPhysics(),
                                    itemCount: _items.length,
                                    gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                                      crossAxisCount: cols,
                                      mainAxisExtent: 100,
                                      crossAxisSpacing: 12,
                                      mainAxisSpacing: 12,
                                    ),
                                    itemBuilder: (_, i) {
                                      final p = _items[i];
                                      return Card(
                                        child: InkWell(
                                          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                                          onTap: () => unawaited(
                                            Navigator.of(context)
                                                .push<void>(
                                                  MaterialPageRoute<void>(
                                                    builder: (_) =>
                                                        ProductDetailScreen(productId: p.id),
                                                  ),
                                                )
                                                .then((_) => _load()),
                                          ),
                                          child: Padding(
                                            padding: const EdgeInsets.all(10),
                                            child: Row(
                                              children: [
                                                ClipRRect(
                                                  borderRadius:
                                                      BorderRadius.circular(AppTheme.radiusSm),
                                                  child: ProductImage(
                                                    p.imageUrl,
                                                    width: 76,
                                                    height: 76,
                                                    fit: BoxFit.cover,
                                                  ),
                                                ),
                                                const SizedBox(width: 12),
                                                Expanded(
                                                  child: Column(
                                                    crossAxisAlignment: CrossAxisAlignment.start,
                                                    mainAxisAlignment: MainAxisAlignment.center,
                                                    children: [
                                                      Text(
                                                        p.name,
                                                        maxLines: 1,
                                                        overflow: TextOverflow.ellipsis,
                                                        style: const TextStyle(
                                                          fontWeight: FontWeight.w700,
                                                          fontSize: 14,
                                                        ),
                                                      ),
                                                      const SizedBox(height: 4),
                                                      Text(
                                                        formatIDR(p.minPrice),
                                                        style: const TextStyle(
                                                          fontWeight: FontWeight.w800,
                                                          color: AppTheme.unidaNavy,
                                                          fontSize: 13.5,
                                                        ),
                                                      ),
                                                      const SizedBox(height: 5),
                                                      StatusBadge.productStatus(p.status),
                                                    ],
                                                  ),
                                                ),
                                                IconButton(
                                                  icon: const Icon(
                                                    Icons.delete_outline,
                                                    color: AppTheme.danger,
                                                  ),
                                                  tooltip: 'Hapus dari wishlist',
                                                  onPressed: () async {
                                                    try {
                                                      await WishlistState.instance.toggle(p.id);
                                                      if (!context.mounted) return;
                                                      AppToast.info(
                                                        context,
                                                        '${p.name} dihapus dari wishlist.',
                                                      );
                                                      await _load();
                                                    } catch (e) {
                                                      if (context.mounted) {
                                                        AppToast.error(
                                                          context,
                                                          e
                                                              .toString()
                                                              .replaceFirst('Exception: ', ''),
                                                        );
                                                      }
                                                    }
                                                  },
                                                ),
                                              ],
                                            ),
                                          ),
                                        ),
                                      );
                                    },
                                  );
                                },
                              ),
                            ),
                          ),
                        ),
    );
  }
}
