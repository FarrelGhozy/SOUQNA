import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/state/app_state.dart';
import '../../../core/utils/date_id.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/product_image.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../auth/screens/login_screen.dart';
import '../../cart/screens/checkout_screen.dart';
import '../../chat/widgets/floating_chat_sheet.dart';
import '../../orders/screens/merchant_orders_screen.dart';
import 'store_detail_screen.dart';

/// Detail produk responsif (1 kolom HP, 2 kolom simetris Tablet/Web >= 840px):
/// varian `isActive` guard, stepper qty, `+ Keranjang` & `Beli Sekarang`, wishlist & ulasan.
class ProductDetailScreen extends StatefulWidget {
  final String productId;
  const ProductDetailScreen({super.key, required this.productId});

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  bool _loading = true;
  bool _adding = false;
  String? _error;
  ProductMock? _p;
  StoreMock? _store;
  List<ReviewMock> _reviews = const [];
  int _sel = 0;
  int _qty = 1;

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
      final prod = await _api.getProduct(widget.productId);
      if (prod == null) {
        if (mounted) setState(() => _error = 'Produk tidak ditemukan atau telah dihapus.');
        return;
      }
      final results = await Future.wait<dynamic>([
        _api.getStore(prod.storeId),
        _api.getReviews(prod.id),
      ]);
      if (!mounted) return;
      final firstSelectable = prod.variants.indexWhere((v) => v.isActive && v.stock > 0);
      setState(() {
        _p = prod;
        _store = results[0] as StoreMock?;
        _reviews = results[1] as List<ReviewMock>;
        _sel = firstSelectable >= 0 ? firstSelectable : 0;
        _qty = 1;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _handleAddToCart({bool directCheckout = false}) async {
    final prod = _p;
    if (prod == null || prod.variants.isEmpty) return;
    final v = prod.variants[_sel];

    if (directCheckout && _auth.session.value == null) {
      AppToast.info(context, 'Silakan masuk akun untuk melanjutkan checkout COD.');
      await Navigator.of(context).push<void>(
        MaterialPageRoute<void>(
          builder: (_) => Scaffold(
            appBar: AppBar(
              flexibleSpace: AppTheme.topBarFlexibleSpace,
              title: const Text('Masuk Akun'),
            ),
            body: const LoginScreen(notice: 'Masuk untuk melanjutkan checkout COD.'),
          ),
        ),
      );
      if (!mounted || _auth.session.value == null) return;
    }

    setState(() => _adding = true);
    try {
      await CartState.instance.addItem(v.id, _qty);
      if (!mounted) return;
      AppToast.success(context, '${prod.name} (${v.label}) ditambahkan ke keranjang.');
      if (directCheckout) {
        await Navigator.of(context).push<void>(
          MaterialPageRoute<void>(builder: (_) => const CheckoutScreen()),
        );
        if (mounted) unawaited(_load());
      }
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  Future<void> _handleToggleWishlist() async {
    final prod = _p;
    if (prod == null) return;
    if (_auth.session.value == null) {
      AppToast.info(context, 'Masuk dulu untuk menyimpan wishlist.');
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
      final added = await WishlistState.instance.toggle(prod.id);
      if (!mounted) return;
      if (added) {
        AppToast.success(context, 'Disimpan ke wishlist.');
      } else {
        AppToast.info(context, 'Dihapus dari wishlist.');
      }
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Detail Produk'),
      ),
      body: _loading
          ? const SingleChildScrollView(
              child: ResponsiveContent(
                maxWidth: 1080,
                child: Column(
                  children: [
                    SkeletonBox(width: double.infinity, height: 260, radius: AppTheme.radiusLg),
                    SizedBox(height: 16),
                    SkeletonBox(width: 240, height: 22),
                    SizedBox(height: 10),
                    SkeletonBox(width: 140, height: 26),
                  ],
                ),
              ),
            )
          : _error != null
              ? ErrorView(message: _error!, onRetry: _load)
              : _p == null
                  ? const EmptyState(
                      icon: Icons.inventory_2_outlined,
                      title: 'Produk Tidak Ditemukan',
                      description: 'Produk mungkin telah dihapus atau disembunyikan.',
                    )
                  : _buildBody(_p!),
    );
  }

  Widget _buildBody(ProductMock prod) {
    final v = prod.variants.isNotEmpty ? prod.variants[_sel] : null;
    final hidden = prod.status != 'published';
    final storeOff = _store == null || _store!.status != 'active';
    final variantInvalid = v == null || !v.isActive || v.stock <= 0;
    final blocked = prod.outOfStock || hidden || storeOff || variantInvalid;
    final isOwner = _auth.session.value != null &&
        _store != null &&
        _store!.ownerId == _auth.session.value!.id;
    final avgRating = _reviews.isNotEmpty
        ? (_reviews.fold<int>(0, (s, r) => s + r.rating) / _reviews.length).toStringAsFixed(1)
        : null;

    final mediaPane = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(AppTheme.radiusLg),
          child: AspectRatio(
            aspectRatio: 1.15,
            child: Stack(
              fit: StackFit.expand,
              children: [
                ProductImage(prod.imageUrl, fit: BoxFit.cover, errorIconSize: 56, showLoading: true),
                if (prod.outOfStock)
                  const Positioned(
                    top: 12,
                    left: 12,
                    child: StatusBadge(
                      label: 'Stok Habis',
                      backgroundColor: AppTheme.danger,
                      textColor: Colors.white,
                    ),
                  ),
              ],
            ),
          ),
        ),
        if (_store != null) ...[
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 22,
                    backgroundColor: AppTheme.unidaNavy,
                    child: Text(
                      _store!.name.isNotEmpty ? _store!.name.substring(0, 1).toUpperCase() : 'T',
                      style: const TextStyle(
                        color: AppTheme.unidaGold,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: InkWell(
                      onTap: () => unawaited(
                        Navigator.of(context).push<void>(
                          MaterialPageRoute<void>(
                            builder: (_) => StoreDetailScreen(storeId: _store!.id),
                          ),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _store!.name,
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 14,
                              color: AppTheme.unidaNavy,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${_store!.pickupLocation} · ${_store!.deliveryAvailable ? 'Bisa Antar (${_store!.deliveryFee == 0 ? 'Gratis' : formatIDR(_store!.deliveryFee)})' : 'Ambil di Gerai'}',
                            style: const TextStyle(fontSize: 12, color: AppTheme.muted),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  if (isOwner)
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 38),
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                      ),
                      onPressed: () => unawaited(
                        Navigator.of(context).push<void>(
                          MaterialPageRoute<void>(
                            builder: (_) => MerchantOrdersScreen(ownerId: _auth.session.value!.id),
                          ),
                        ),
                      ),
                      child: const Text('Kelola', style: TextStyle(fontSize: 12)),
                    )
                  else
                    OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 38),
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                      ),
                      icon: const Icon(Icons.chat_outlined, size: 16, color: AppTheme.unidaBlue),
                      label: const Text('Chat', style: TextStyle(fontSize: 12)),
                      onPressed: () =>
                          unawaited(FloatingChatSheet.show(context, storeId: prod.storeId)),
                    ),
                ],
              ),
            ),
          ),
        ],
      ],
    );

    final infoPane = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            if (storeOff)
              StatusBadge.storeStatus(_store?.status ?? 'inactive')
            else if (hidden)
              StatusBadge.productStatus(prod.status)
            else if (prod.outOfStock)
              const StatusBadge(
                label: 'Stok Habis',
                backgroundColor: AppTheme.dangerSoft,
                textColor: AppTheme.danger,
              )
            else
              const StatusBadge(
                label: 'Tersedia (COD)',
                backgroundColor: AppTheme.successSoft,
                textColor: AppTheme.success,
              ),
            if (avgRating != null)
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.star_rounded, size: 16, color: AppTheme.unidaGold),
                  const SizedBox(width: 2),
                  Text(
                    '$avgRating (${_reviews.length} ulasan)',
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: AppTheme.unidaNavy,
                    ),
                  ),
                ],
              ),
          ],
        ),
        const SizedBox(height: 10),
        Text(
          prod.name,
          style: const TextStyle(
            fontSize: 22,
            fontWeight: FontWeight.w800,
            color: AppTheme.unidaNavy,
            height: 1.25,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          v != null ? formatIDR(v.price) : '-',
          style: const TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.w800,
            color: AppTheme.unidaBlue,
          ),
        ),
        const SizedBox(height: 12),

        if (hidden)
          const Padding(
            padding: EdgeInsets.only(bottom: 10),
            child: AppAlert.warning('Produk sedang disembunyikan penjual dan tidak dapat dibeli.'),
          ),
        if (storeOff)
          const Padding(
            padding: EdgeInsets.only(bottom: 10),
            child: AppAlert.danger('Toko penjual sedang tidak beroperasi sementara.'),
          ),
        if (prod.outOfStock && !hidden && !storeOff)
          const Padding(
            padding: EdgeInsets.only(bottom: 10),
            child: AppAlert.danger('Semua varian produk ini sedang habis terjual.'),
          ),

        // Pemilih Varian
        const Text(
          'Pilih Varian',
          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: AppTheme.unidaNavy),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (var i = 0; i < prod.variants.length; i++)
              Builder(
                builder: (_) {
                  final x = prod.variants[i];
                  final disabled = !x.isActive || x.stock <= 0;
                  final selected = i == _sel;
                  final statusSuffix = !x.isActive
                      ? 'Nonaktif'
                      : (x.stock > 0 ? 'Stok ${x.stock}' : 'Habis');
                  return ChoiceChip(
                    selected: selected,
                    label: Text(
                      '${x.label} · ${formatIDR(x.price)} ($statusSuffix)',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                        color: disabled
                            ? AppTheme.muted
                            : (selected ? AppTheme.unidaNavy : AppTheme.unidaText),
                      ),
                    ),
                    onSelected: disabled
                        ? null
                        : (_) => setState(() {
                              _sel = i;
                              _qty = 1;
                            }),
                  );
                },
              ),
          ],
        ),
        const SizedBox(height: 16),

        // Quantity Stepper
        Row(
          children: [
            const Text(
              'Jumlah:',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: AppTheme.unidaNavy),
            ),
            const SizedBox(width: 12),
            Container(
              decoration: BoxDecoration(
                color: AppTheme.surface,
                border: Border.all(color: AppTheme.borderStrong),
                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  IconButton(
                    constraints: const BoxConstraints(minWidth: 38, minHeight: 38),
                    icon: const Icon(Icons.remove, size: 18),
                    onPressed: (blocked || _qty <= 1) ? null : () => setState(() => _qty--),
                  ),
                  SizedBox(
                    width: 34,
                    child: Text(
                      '$_qty',
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                    ),
                  ),
                  IconButton(
                    constraints: const BoxConstraints(minWidth: 38, minHeight: 38),
                    icon: const Icon(Icons.add, size: 18),
                    onPressed: (blocked || _qty >= v.stock) ? null : () => setState(() => _qty++),
                  ),
                ],
              ),
            ),
            if (v != null && v.isActive && v.stock > 0) ...[
              const SizedBox(width: 10),
              Text(
                'Sisa ${v.stock}',
                style: const TextStyle(fontSize: 12, color: AppTheme.muted),
              ),
            ],
          ],
        ),
        const SizedBox(height: 18),

        // Tombol Aksi Utama (Keranjang, Beli Sekarang, Wishlist)
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [
            SizedBox(
              width: double.infinity,
              child: Row(
                children: [
                  Expanded(
                    flex: 5,
                    child: ElevatedButton.icon(
                      onPressed: (blocked || _adding) ? null : () => _handleAddToCart(),
                      icon: const Icon(Icons.add_shopping_cart, size: 18),
                      label: Text(_adding ? 'Menambahkan...' : '+ Keranjang'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    flex: 5,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.unidaGold,
                        foregroundColor: AppTheme.unidaNavy,
                      ),
                      onPressed: (blocked || _adding)
                          ? null
                          : () => _handleAddToCart(directCheckout: true),
                      child: const Text('Beli Sekarang'),
                    ),
                  ),
                ],
              ),
            ),
            ListenableBuilder(
              listenable: WishlistState.instance,
              builder: (_, _) {
                final wished = WishlistState.instance.contains(prod.id);
                return SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: wished ? AppTheme.danger : AppTheme.unidaNavy,
                      side: BorderSide(color: wished ? AppTheme.danger : AppTheme.borderStrong),
                    ),
                    onPressed: _handleToggleWishlist,
                    icon: Icon(
                      wished ? Icons.favorite : Icons.favorite_border,
                      color: wished ? AppTheme.danger : AppTheme.unidaNavy,
                      size: 18,
                    ),
                    label: Text(wished ? 'Disimpan di Wishlist' : 'Simpan ke Wishlist'),
                  ),
                );
              },
            ),
          ],
        ),
        const SizedBox(height: 18),

        // Deskripsi Produk
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Deskripsi Produk',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: AppTheme.unidaNavy,
                  ),
                ),
                const Divider(height: 20),
                Text(
                  prod.description.isEmpty
                      ? 'Tidak ada deskripsi rinci untuk produk ini.'
                      : prod.description,
                  style: const TextStyle(fontSize: 13.5, height: 1.5, color: AppTheme.unidaText),
                ),
                const SizedBox(height: 12),
                Text(
                  'Dipublikasikan pada ${formatDateWIB(prod.createdAt)} WIB',
                  style: const TextStyle(fontSize: 11.5, color: AppTheme.muted),
                ),
              ],
            ),
          ),
        ),
      ],
    );

    return RefreshIndicator(
      onRefresh: _load,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: ResponsiveContent(
          maxWidth: 1080,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ResponsiveTwoPane(
                primary: mediaPane,
                secondary: infoPane,
                primaryFlex: 5,
                secondaryFlex: 6,
                gap: 24,
              ),
              const SizedBox(height: 24),

              // Section Ulasan
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Ulasan Pembeli (${_reviews.length})',
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                          color: AppTheme.unidaNavy,
                        ),
                      ),
                      const Divider(height: 20),
                      if (_reviews.isEmpty)
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 12),
                          child: Text(
                            'Belum ada ulasan dari pesanan selesai untuk produk ini.',
                            style: TextStyle(color: AppTheme.muted, fontSize: 13),
                          ),
                        )
                      else
                        for (var i = 0; i < _reviews.length; i++) ...[
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 8),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Row(
                                      children: [
                                        for (var s = 1; s <= 5; s++)
                                          Icon(
                                            s <= _reviews[i].rating
                                                ? Icons.star_rounded
                                                : Icons.star_border_rounded,
                                            size: 16,
                                            color: s <= _reviews[i].rating
                                                ? AppTheme.unidaGold
                                                : AppTheme.borderStrong,
                                          ),
                                      ],
                                    ),
                                    Text(
                                      formatDateWIB(_reviews[i].createdAt),
                                      style: const TextStyle(fontSize: 11, color: AppTheme.muted),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  _reviews[i].text.isEmpty
                                      ? '(Tanpa komentar tertulis)'
                                      : _reviews[i].text,
                                  style: const TextStyle(fontSize: 13, color: AppTheme.unidaText),
                                ),
                              ],
                            ),
                          ),
                          if (i < _reviews.length - 1) const Divider(height: 1),
                        ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }
}
