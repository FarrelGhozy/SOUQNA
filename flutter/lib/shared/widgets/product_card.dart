import 'package:flutter/material.dart';
import '../../core/auth/mock_auth.dart';
import '../../core/models/app_models.dart';
import '../../core/state/app_state.dart';
import '../../core/utils/money.dart';
import '../../core/utils/rating.dart';
import '../../features/auth/screens/login_screen.dart';
import '../../features/catalog/screens/store_detail_screen.dart';
import '../theme/app_theme.dart';
import 'app_toast.dart';
import 'product_image.dart';

/// Kartu produk resmi SOUQNA — parity FE `ProductCard.tsx`:
/// badge COD + jumlah varian, rating helper, wishlist toggle, & tombol quick-add.
class ProductCard extends StatefulWidget {
  final ProductMock p;
  final String? storeName;
  final VoidCallback? onTap;

  const ProductCard({
    super.key,
    required this.p,
    this.onTap,
    this.storeName,
  });

  @override
  State<ProductCard> createState() => _ProductCardState();
}

class _ProductCardState extends State<ProductCard> {
  bool _adding = false;

  Future<void> _handleToggleWishlist() async {
    if (MockAuth.instance.session.value == null) {
      AppToast.info(context, 'Masuk dulu untuk menyimpan produk ke wishlist.');
      await Navigator.of(context).push<void>(
        MaterialPageRoute<void>(
          builder: (_) => Scaffold(
            appBar: AppBar(
              flexibleSpace: AppTheme.topBarFlexibleSpace,
              title: const Text('Masuk Akun'),
            ),
            body: const LoginScreen(notice: 'Masuk dulu untuk menyimpan wishlist.'),
          ),
        ),
      );
      return;
    }
    try {
      final added = await WishlistState.instance.toggle(widget.p.id);
      if (!mounted) return;
      if (added) {
        AppToast.success(context, '${widget.p.name} disimpan ke wishlist.');
      } else {
        AppToast.info(context, '${widget.p.name} dihapus dari wishlist.');
      }
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> _handleQuickAdd() async {
    final p = widget.p;
    if (p.outOfStock) return;
    final activeVars = p.activeVariants;
    if (activeVars.length != 1 || activeVars.first.stock <= 0) {
      widget.onTap?.call();
      return;
    }

    setState(() => _adding = true);
    try {
      await CartState.instance.addItem(activeVars.first.id, 1);
      if (mounted) AppToast.success(context, '${p.name} ditambahkan ke keranjang.');
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.p;
    final habis = p.outOfStock;
    final ratingInfo = productDisplayRating(p);
    final variantCount = p.activeVariants.length;

    return Card(
      elevation: 0,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        side: const BorderSide(color: AppTheme.border),
      ),
      child: InkWell(
        onTap: widget.onTap,
        splashColor: AppTheme.unidaBlue.withValues(alpha: 0.08),
        highlightColor: AppTheme.unidaGold.withValues(alpha: 0.05),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AspectRatio(
              aspectRatio: 1.24,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Opacity(
                    opacity: habis ? 0.65 : 1.0,
                    child: ProductImage(
                      p.imageUrl,
                      fit: BoxFit.cover,
                      showLoading: true,
                    ),
                  ),
                  // Badges kiri atas
                  Positioned(
                    top: 8,
                    left: 8,
                    right: 40,
                    child: Wrap(
                      spacing: 4,
                      runSpacing: 4,
                      children: [
                        if (habis)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
                            decoration: BoxDecoration(
                              color: AppTheme.danger,
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: const Text(
                              'Stok habis',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          )
                        else ...[
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
                            decoration: BoxDecoration(
                              color: AppTheme.unidaNavy.withValues(alpha: 0.88),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: const Text(
                              'COD',
                              style: TextStyle(
                                color: AppTheme.unidaGold,
                                fontSize: 9,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 0.5,
                              ),
                            ),
                          ),
                          if (variantCount > 1)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.92),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Text(
                                '$variantCount Varian',
                                style: const TextStyle(
                                  color: AppTheme.unidaNavy,
                                  fontSize: 9,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                        ],
                      ],
                    ),
                  ),
                  // Tombol wishlist kanan atas
                  Positioned(
                    top: 6,
                    right: 6,
                    child: ListenableBuilder(
                      listenable: WishlistState.instance,
                      builder: (_, _) {
                        final wished = WishlistState.instance.contains(p.id);
                        return Material(
                          color: Colors.white.withValues(alpha: 0.92),
                          shape: const CircleBorder(),
                          child: InkWell(
                            customBorder: const CircleBorder(),
                            onTap: _handleToggleWishlist,
                            child: Padding(
                              padding: const EdgeInsets.all(6),
                              child: Icon(
                                wished ? Icons.favorite : Icons.favorite_border,
                                size: 16,
                                color: wished ? AppTheme.danger : AppTheme.unidaNavy,
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(9, 6, 9, 7),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Rating riil dari ulasan backend/mock
                    if (ratingInfo.reviewCount > 0 && ratingInfo.rating != null)
                      Row(
                        children: [
                          const Icon(Icons.star_rounded, size: 12, color: AppTheme.unidaGold),
                          const SizedBox(width: 2),
                          Text(
                            ratingInfo.rating!,
                            style: const TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                              color: AppTheme.unidaNavy,
                            ),
                          ),
                          const SizedBox(width: 3),
                          Text(
                            '(${ratingInfo.reviewCount})',
                            style: const TextStyle(fontSize: 10, color: AppTheme.muted),
                          ),
                        ],
                      )
                    else
                      const Text(
                        'Belum ada ulasan',
                        style: TextStyle(fontSize: 10, color: AppTheme.muted),
                      ),
                    const SizedBox(height: 2),
                    Text(
                      p.name,
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 12,
                        color: AppTheme.unidaText,
                        height: 1.2,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 2),
                    GestureDetector(
                      onTap: () {
                        Navigator.of(context).push<void>(
                          MaterialPageRoute<void>(
                            builder: (_) => StoreDetailScreen(storeId: p.storeId),
                          ),
                        );
                      },
                      child: Row(
                        children: [
                          const Icon(Icons.storefront, size: 11, color: AppTheme.muted),
                          const SizedBox(width: 3),
                          Expanded(
                            child: Text(
                              widget.storeName ?? '-',
                              style: const TextStyle(
                                fontSize: 10.5,
                                color: AppTheme.muted,
                                fontWeight: FontWeight.w500,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Spacer(),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              if (variantCount > 1)
                                const Text(
                                  'Mulai dari',
                                  style: TextStyle(fontSize: 9.5, color: AppTheme.muted, height: 1),
                                ),
                              Text(
                                formatIDR(p.minPrice),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 13,
                                  color: AppTheme.unidaNavy,
                                ),
                              ),
                            ],
                          ),
                        ),
                        if (!habis)
                          SizedBox(
                            width: 28,
                            height: 28,
                            child: IconButton(
                              padding: EdgeInsets.zero,
                              style: IconButton.styleFrom(
                                backgroundColor: AppTheme.unidaBlue,
                                foregroundColor: Colors.white,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(7),
                                ),
                              ),
                              tooltip: variantCount > 1
                                  ? 'Pilih varian'
                                  : 'Tambah ke keranjang',
                              onPressed: _adding ? null : _handleQuickAdd,
                              icon: _adding
                                  ? const SizedBox(
                                      width: 13,
                                      height: 13,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                        color: Colors.white,
                                      ),
                                    )
                                  : const Icon(Icons.add, size: 16),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
