import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/product_image.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import '../../../shared/widgets/status_badge.dart';
import 'product_form_screen.dart';

/// Daftar produk toko milik sendiri dengan pencarian, filter status, konfirmasi hapus, & grid responsif.
class ProductListScreen extends StatefulWidget {
  final String ownerId;
  final String storeId;
  final bool isEmbedded;

  const ProductListScreen({
    super.key,
    required this.ownerId,
    required this.storeId,
    this.isEmbedded = false,
  });

  @override
  State<ProductListScreen> createState() => _ProductListScreenState();
}

class _ProductListScreenState extends State<ProductListScreen> {
  final _api = ApiClient.instance;
  final _searchCtrl = TextEditingController();
  bool _loading = true;
  String? _err;
  String _statusFilter = 'all';
  List<ProductMock> _products = const [];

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
      _err = null;
    });
    try {
      final list = await _api.getMyProducts(widget.storeId);
      if (mounted) setState(() => _products = list);
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<ProductMock> get _filtered {
    final q = _searchCtrl.text.trim().toLowerCase();
    return _products.where((p) {
      if (_statusFilter != 'all' && p.status != _statusFilter) return false;
      if (q.isNotEmpty && !p.name.toLowerCase().contains(q)) return false;
      return true;
    }).toList();
  }

  Future<void> _toggleStatus(ProductMock p) async {
    final next = p.status == 'published' ? 'hidden' : 'published';
    try {
      await _api.updateMyProduct(ownerId: widget.ownerId, productId: p.id, status: next);
      if (!mounted) return;
      AppToast.success(
        context,
        next == 'published'
            ? '${p.name} ditayangkan ke katalog.'
            : '${p.name} disembunyikan dari katalog.',
      );
      await _load();
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> _confirmDelete(ProductMock p) async {
    final ok = await showConfirmDialog(
      context,
      title: 'Hapus Produk',
      message: 'Apakah Anda yakin ingin menghapus/mengarsipkan "${p.name}"?',
      confirmLabel: 'Hapus Produk',
      isDanger: true,
    );
    if (!ok) return;
    try {
      await _api.deleteMyProduct(ownerId: widget.ownerId, productId: p.id);
      if (!mounted) return;
      AppToast.info(context, '${p.name} berhasil dihapus/diarsipkan.');
      await _load();
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    }
  }

  void _openForm({String? productId}) {
    unawaited(
      Navigator.of(context)
          .push<void>(
            MaterialPageRoute<void>(
              builder: (_) => ProductFormScreen(
                ownerId: widget.ownerId,
                storeId: widget.storeId,
                productId: productId,
              ),
            ),
          )
          .then((_) => _load()),
    );
  }

  Widget _buildBody(BuildContext context) {
    if (_loading) {
      return const SingleChildScrollView(
        child: ResponsiveContent(maxWidth: 960, child: OrderListSkeleton(count: 3)),
      );
    }
    if (_err != null) return ErrorView(message: _err!, onRetry: _load);

    final list = _filtered;

    return RefreshIndicator(
      onRefresh: _load,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: ResponsiveContent(
          maxWidth: 960,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _searchCtrl,
                      onChanged: (_) => setState(() {}),
                      decoration: InputDecoration(
                        hintText: 'Cari produk toko...',
                        prefixIcon: const Icon(Icons.search, color: AppTheme.unidaBlue, size: 20),
                        suffixIcon: _searchCtrl.text.isEmpty
                            ? null
                            : IconButton(
                                icon: const Icon(Icons.close, size: 18),
                                onPressed: () {
                                  _searchCtrl.clear();
                                  setState(() {});
                                },
                              ),
                      ),
                    ),
                  ),
                  if (widget.isEmbedded) ...[
                    const SizedBox(width: 10),
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.unidaBlue,
                        foregroundColor: Colors.white,
                        minimumSize: const Size(0, 48),
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                      ),
                      onPressed: _openForm,
                      icon: const Icon(Icons.add, size: 18),
                      label: const Text('Tambah'),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final (key, label) in const [
                      ('all', 'Semua'),
                      ('published', 'Tayang'),
                      ('draft', 'Draf'),
                      ('hidden', 'Disembunyikan'),
                      ('suspended', 'Ditangguhkan'),
                    ])
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(label),
                          selected: _statusFilter == key,
                          onSelected: (_) => setState(() => _statusFilter = key),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              if (list.isEmpty)
                EmptyState(
                  icon: Icons.inventory_2_outlined,
                  title: _products.isEmpty ? 'Belum Ada Produk' : 'Tidak Ada Hasil',
                  description: _products.isEmpty
                      ? 'Tambahkan produk pertama agar pembeli kampus dapat memesan.'
                      : 'Tidak ada produk yang cocok dengan pencarian/filter ini.',
                  actionLabel: _products.isEmpty ? 'Tambah Produk Pertama' : null,
                  onAction: _products.isEmpty ? _openForm : null,
                )
              else
                LayoutBuilder(
                  builder: (_, constraints) {
                    final cols = constraints.maxWidth >= 760 ? 2 : 1;
                    return GridView.builder(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      itemCount: list.length,
                      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: cols,
                        mainAxisExtent: 112,
                        crossAxisSpacing: 12,
                        mainAxisSpacing: 12,
                      ),
                      itemBuilder: (_, idx) {
                        final p = list[idx];
                        final totalStock = p.variants.fold<int>(0, (a, v) => a + v.stock);
                        return Card(
                          child: InkWell(
                            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                            onTap: () => _openForm(productId: p.id),
                            child: Padding(
                              padding: const EdgeInsets.all(10),
                              child: Row(
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                                    child: ProductImage(
                                      p.imageUrl,
                                      width: 80,
                                      height: 80,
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
                                            color: AppTheme.unidaText,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          '${formatIDR(p.minPrice)} · Stok: $totalStock',
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w700,
                                            color: AppTheme.unidaNavy,
                                          ),
                                        ),
                                        const SizedBox(height: 6),
                                        StatusBadge.productStatus(p.status),
                                      ],
                                    ),
                                  ),
                                  PopupMenuButton<String>(
                                    icon: const Icon(Icons.more_vert, color: AppTheme.muted),
                                    onSelected: (v) {
                                      if (v == 'toggle') {
                                        unawaited(_toggleStatus(p));
                                      } else if (v == 'delete') {
                                        unawaited(_confirmDelete(p));
                                      }
                                    },
                                    itemBuilder: (_) => [
                                      PopupMenuItem(
                                        value: 'toggle',
                                        child: Row(
                                          children: [
                                            Icon(
                                              p.status == 'published'
                                                  ? Icons.visibility_off_outlined
                                                  : Icons.visibility_outlined,
                                              size: 18,
                                              color: AppTheme.unidaNavy,
                                            ),
                                            const SizedBox(width: 8),
                                            Text(p.status == 'published'
                                                ? 'Sembunyikan'
                                                : 'Tayangkan'),
                                          ],
                                        ),
                                      ),
                                      const PopupMenuItem(
                                        value: 'delete',
                                        child: Row(
                                          children: [
                                            Icon(Icons.delete_outline,
                                                size: 18, color: AppTheme.danger),
                                            SizedBox(width: 8),
                                            Text(
                                              'Hapus Produk',
                                              style: TextStyle(color: AppTheme.danger),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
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
              const SizedBox(height: 76),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final body = _buildBody(context);

    if (widget.isEmbedded) {
      return body;
    }

    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: Text('Produk Saya (${_products.length})'),
      ),
      floatingActionButton: FloatingActionButton(
        backgroundColor: AppTheme.unidaBlue,
        foregroundColor: Colors.white,
        onPressed: _openForm,
        child: const Icon(Icons.add),
      ),
      body: body,
    );
  }
}
