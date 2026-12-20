import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/product_image.dart';
import '../../../shared/widgets/responsive_layout.dart';

class _VarRow {
  String? id;
  final TextEditingController label = TextEditingController();
  final TextEditingController price = TextEditingController();
  final TextEditingController stock = TextEditingController();
  bool isActive = true;

  void dispose() {
    label.dispose();
    price.dispose();
    stock.dispose();
  }
}

/// Form tambah/edit produk + kelola varian responsif (tanpa hardcoded width sempit).
class ProductFormScreen extends StatefulWidget {
  final String ownerId;
  final String storeId;
  final String? productId;

  const ProductFormScreen({
    super.key,
    required this.ownerId,
    required this.storeId,
    this.productId,
  });

  @override
  State<ProductFormScreen> createState() => _ProductFormScreenState();
}

class _ProductFormScreenState extends State<ProductFormScreen> {
  final _api = ApiClient.instance;
  final _name = TextEditingController();
  final _desc = TextEditingController();
  final _img = TextEditingController();

  bool _loading = true;
  bool _busy = false;
  String? _err;
  List<Category> _cats = const [];
  String _cat = 'cat-01';
  String _status = 'draft';
  final List<_VarRow> _vars = [_VarRow()];

  bool get _isNew => widget.productId == null;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _name.dispose();
    _desc.dispose();
    _img.dispose();
    for (final v in _vars) {
      v.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final cats = await _api.getCategories();
      _cats = cats;
      if (_cats.isNotEmpty && !_cats.any((c) => c.id == _cat)) {
        _cat = _cats.first.id;
      }
      if (!_isNew) {
        final mine = await _api.getMyProducts(widget.storeId);
        final prod = mine.where((e) => e.id == widget.productId).firstOrNull;
        if (prod == null) throw Exception('Produk tidak ditemukan atau bukan milik tokomu.');
        _name.text = prod.name;
        _desc.text = prod.description;
        _img.text = prod.imageUrl;
        _cat = prod.categoryId;
        _status = prod.status == 'suspended' ? 'hidden' : prod.status;
        for (final v in _vars) {
          v.dispose();
        }
        _vars
          ..clear()
          ..addAll(
            prod.variants.map((v) {
              final r = _VarRow()
                ..id = v.id
                ..isActive = v.isActive;
              r.label.text = v.label;
              r.price.text = v.price.toString();
              r.stock.text = v.stock.toString();
              return r;
            }),
          );
        if (_vars.isEmpty) _vars.add(_VarRow());
      }
    } catch (e) {
      _err = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  int? _parseNonNegativeInt(String raw) {
    final cleaned = raw.trim();
    if (cleaned.isEmpty || !RegExp(r'^\d+$').hasMatch(cleaned)) return null;
    return int.tryParse(cleaned);
  }

  Future<void> _save() async {
    setState(() {
      _busy = true;
      _err = null;
    });
    try {
      final parsedVars = <({String? id, String label, int price, int stock, bool isActive})>[];
      for (final r in _vars) {
        final label = r.label.text.trim();
        final price = _parseNonNegativeInt(r.price.text);
        final stock = _parseNonNegativeInt(r.stock.text);
        if (label.isEmpty) throw Exception('Semua label varian wajib diisi.');
        if (price == null) throw Exception('Harga varian "$label" harus berupa angka >= 0.');
        if (stock == null) throw Exception('Stok varian "$label" harus berupa angka >= 0.');
        parsedVars.add((id: r.id, label: label, price: price, stock: stock, isActive: r.isActive));
      }

      if (_isNew) {
        await _api.createMyProduct(
          storeId: widget.storeId,
          ownerId: widget.ownerId,
          name: _name.text,
          categoryId: _cat,
          description: _desc.text,
          status: _status,
          imageUrl: _img.text,
          variants: parsedVars
              .map((v) => VariantMock('', v.label, v.price, v.stock, v.isActive))
              .toList(),
        );
      } else {
        await _api.updateMyProduct(
          ownerId: widget.ownerId,
          productId: widget.productId!,
          name: _name.text,
          categoryId: _cat,
          description: _desc.text,
          status: _status,
          imageUrl: _img.text,
        );
        final mine = await _api.getMyProducts(widget.storeId);
        final cur = mine.firstWhere((e) => e.id == widget.productId);
        for (final v in parsedVars) {
          if (v.id != null) {
            final c = cur.variants.where((x) => x.id == v.id).firstOrNull;
            if (c == null ||
                c.label != v.label ||
                c.price != v.price ||
                c.stock != v.stock ||
                c.isActive != v.isActive) {
              await _api.updateMyVariant(
                ownerId: widget.ownerId,
                variantId: v.id!,
                label: v.label,
                price: v.price,
                stock: v.stock,
                isActive: v.isActive,
              );
            }
          } else {
            await _api.createMyVariant(
              ownerId: widget.ownerId,
              productId: widget.productId!,
              label: v.label,
              price: v.price,
              stock: v.stock,
              isActive: v.isActive,
            );
          }
        }
      }
      if (!mounted) return;
      AppToast.success(context, _isNew ? 'Produk berhasil ditambahkan.' : 'Produk berhasil diperbarui.');
      Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: Text(_isNew ? 'Tambah Produk' : 'Edit Produk'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              child: ResponsiveContent(
                maxWidth: 760,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_err != null) ...[
                      AppAlert.danger(_err!),
                      const SizedBox(height: 12),
                    ],
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text(
                              'Informasi Produk',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                color: AppTheme.unidaNavy,
                              ),
                            ),
                            const Divider(height: 20),
                            TextField(
                              controller: _name,
                              decoration: const InputDecoration(
                                labelText: 'Nama Produk* (min. 3 karakter)',
                              ),
                            ),
                            const SizedBox(height: 12),
                            if (_cats.isNotEmpty)
                              DropdownButtonFormField<String>(
                                initialValue: _cats.any((c) => c.id == _cat) ? _cat : _cats.first.id,
                                items: [
                                  for (final c in _cats)
                                    DropdownMenuItem(value: c.id, child: Text(c.name)),
                                ],
                                onChanged: (v) => setState(() => _cat = v ?? _cats.first.id),
                                decoration: const InputDecoration(labelText: 'Kategori'),
                              ),
                            const SizedBox(height: 12),
                            TextField(
                              controller: _desc,
                              maxLines: 3,
                              decoration: const InputDecoration(
                                labelText: 'Deskripsi Produk',
                                alignLabelWithHint: true,
                              ),
                            ),
                            const SizedBox(height: 12),
                            DropdownButtonFormField<String>(
                              initialValue: _status,
                              items: const [
                                DropdownMenuItem(value: 'draft', child: Text('Draf (belum tayang)')),
                                DropdownMenuItem(value: 'published', child: Text('Tayang (publik)')),
                                DropdownMenuItem(value: 'hidden', child: Text('Disembunyikan (arsip)')),
                              ],
                              onChanged: (v) => setState(() => _status = v ?? 'draft'),
                              decoration: const InputDecoration(labelText: 'Status Tayang'),
                            ),
                            const SizedBox(height: 12),
                            TextField(
                              controller: _img,
                              onChanged: (_) => setState(() {}),
                              decoration: const InputDecoration(
                                labelText: 'URL Gambar Produk (opsional)',
                                hintText: 'https://... atau /images/products/...',
                                helperText: 'Kosongkan jika belum ada foto (tampil placeholder aman).',
                              ),
                            ),
                            if (_img.text.trim().isNotEmpty) ...[
                              const SizedBox(height: 10),
                              ClipRRect(
                                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                                child: SizedBox(
                                  height: 140,
                                  child: ProductImage(_img.text.trim(), fit: BoxFit.cover),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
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
                                  'Varian Produk (min. 1)',
                                  style: TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w800,
                                    color: AppTheme.unidaNavy,
                                  ),
                                ),
                                TextButton.icon(
                                  onPressed: () => setState(() => _vars.add(_VarRow())),
                                  icon: const Icon(Icons.add, size: 18),
                                  label: const Text('Tambah'),
                                ),
                              ],
                            ),
                            const Divider(height: 16),
                            for (var i = 0; i < _vars.length; i++)
                              Container(
                                margin: const EdgeInsets.only(bottom: 12),
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: AppTheme.surfaceMuted,
                                  borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                                  border: Border.all(color: AppTheme.border),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.stretch,
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text(
                                          'Varian ${i + 1}',
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w700,
                                            fontSize: 12.5,
                                            color: AppTheme.unidaNavy,
                                          ),
                                        ),
                                        Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            const Text('Aktif', style: TextStyle(fontSize: 12)),
                                            Switch(
                                              value: _vars[i].isActive,
                                              activeThumbColor: AppTheme.unidaGold,
                                              onChanged: (val) =>
                                                  setState(() => _vars[i].isActive = val),
                                            ),
                                            if (_vars.length > 1)
                                              IconButton(
                                                tooltip: 'Hapus varian',
                                                icon: const Icon(Icons.delete_outline,
                                                    color: AppTheme.danger, size: 20),
                                                onPressed: () {
                                                  setState(() {
                                                    final removed = _vars.removeAt(i);
                                                    removed.dispose();
                                                  });
                                                },
                                              ),
                                          ],
                                        ),
                                      ],
                                    ),
                                    TextField(
                                      controller: _vars[i].label,
                                      decoration: const InputDecoration(
                                        labelText: 'Label Varian (cth: Pedas, Ukuran L)',
                                      ),
                                    ),
                                    const SizedBox(height: 10),
                                    Row(
                                      children: [
                                        Expanded(
                                          child: TextField(
                                            controller: _vars[i].price,
                                            keyboardType: TextInputType.number,
                                            decoration: const InputDecoration(
                                              labelText: 'Harga (Rp)',
                                              prefixText: 'Rp ',
                                            ),
                                          ),
                                        ),
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: TextField(
                                            controller: _vars[i].stock,
                                            keyboardType: TextInputType.number,
                                            decoration: const InputDecoration(
                                              labelText: 'Stok',
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    ElevatedButton(
                      onPressed: _busy ? null : _save,
                      child: Text(_busy ? 'Menyimpan...' : 'Simpan Produk'),
                    ),
                    const SizedBox(height: 20),
                  ],
                ),
              ),
            ),
    );
  }
}
