import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import 'product_detail_screen.dart';

/// Pencarian katalog modern: debounce, kategori pills, filter sheet (sort, harga min/max, preset),
/// active filter chips dismissible, & AdaptiveProductGrid untuk HP/Tablet/Web.
class SearchScreen extends StatefulWidget {
  final String? initialCategoryId;
  final String? initialQuery;

  const SearchScreen({super.key, this.initialCategoryId, this.initialQuery});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _api = ApiClient.instance;
  final _q = TextEditingController();
  Timer? _debounce;

  String _categoryId = '';
  ProductSort _sort = ProductSort.terbaru;
  int? _minPrice;
  int? _maxPrice;
  int _page = 1;
  int _total = 0;
  bool _loading = true;
  String? _error;

  List<Category> _cats = const [];
  List<ProductMock> _prods = const [];
  Map<String, String> _storeMap = const {};

  static const int _limit = 12;

  static const _sortLabels = {
    ProductSort.terbaru: 'Terbaru',
    ProductSort.termurah: 'Termurah',
    ProductSort.termahal: 'Termahal',
    ProductSort.nama: 'Nama (A–Z)',
  };

  @override
  void initState() {
    super.initState();
    _categoryId = widget.initialCategoryId ?? '';
    _q.text = widget.initialQuery ?? '';
    unawaited(_loadMeta());
    unawaited(_search());
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _q.dispose();
    super.dispose();
  }

  Future<void> _loadMeta() async {
    try {
      final results = await Future.wait<dynamic>([
        _api.getCategories(),
        _api.getStores(),
      ]);
      if (!mounted) return;
      final cats = results[0] as List<Category>;
      final sts = results[1] as List<StoreMock>;
      setState(() {
        _cats = cats;
        _storeMap = {for (final s in sts) s.id: s.name};
      });
    } catch (_) {}
  }

  Future<void> _search() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final r = await _api.getProducts(
        q: _q.text.trim().isEmpty ? null : _q.text.trim(),
        categoryId: _categoryId.isEmpty ? null : _categoryId,
        minPrice: _minPrice,
        maxPrice: _maxPrice,
        sort: _sort,
        page: _page,
        limit: _limit,
      );
      if (!mounted) return;
      setState(() {
        _prods = r.data;
        _total = r.total;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _onQueryChanged(String _) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), () {
      _page = 1;
      unawaited(_search());
    });
  }

  void _resetAll() {
    setState(() {
      _categoryId = '';
      _sort = ProductSort.terbaru;
      _minPrice = null;
      _maxPrice = null;
      _page = 1;
    });
    unawaited(_search());
  }

  Future<void> _openFilterSheet() async {
    var draftSort = _sort;
    final minCtrl = TextEditingController(text: _minPrice?.toString() ?? '');
    final maxCtrl = TextEditingController(text: _maxPrice?.toString() ?? '');
    final screenWidth = MediaQuery.sizeOf(context).width;

    Widget content(StateSetter setModalState) => Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Filter & Urutkan',
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      color: AppTheme.unidaNavy,
                    ),
                  ),
                  TextButton(
                    onPressed: () {
                      setModalState(() {
                        draftSort = ProductSort.terbaru;
                        minCtrl.clear();
                        maxCtrl.clear();
                      });
                    },
                    child: const Text('Reset'),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              const Text(
                'Urutkan Produk',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppTheme.unidaNavy),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final entry in _sortLabels.entries)
                    ChoiceChip(
                      label: Text(entry.value),
                      selected: draftSort == entry.key,
                      onSelected: (_) => setModalState(() => draftSort = entry.key),
                    ),
                ],
              ),
              const SizedBox(height: 16),
              const Text(
                'Rentang Harga (Rp)',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppTheme.unidaNavy),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: minCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Min Rp', hintText: '0'),
                    ),
                  ),
                  const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 8),
                    child: Text('—', style: TextStyle(color: AppTheme.muted)),
                  ),
                  Expanded(
                    child: TextField(
                      controller: maxCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Max Rp', hintText: '100000'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  ActionChip(
                    label: const Text('< 15 Rb'),
                    onPressed: () {
                      setModalState(() {
                        minCtrl.clear();
                        maxCtrl.text = '15000';
                      });
                    },
                  ),
                  ActionChip(
                    label: const Text('15–30 Rb'),
                    onPressed: () {
                      setModalState(() {
                        minCtrl.text = '15000';
                        maxCtrl.text = '30000';
                      });
                    },
                  ),
                  ActionChip(
                    label: const Text('> 30 Rb'),
                    onPressed: () {
                      setModalState(() {
                        minCtrl.text = '30000';
                        maxCtrl.clear();
                      });
                    },
                  ),
                ],
              ),
              const SizedBox(height: 18),
              ElevatedButton(
                onPressed: () {
                  final rawMin = int.tryParse(minCtrl.text.trim());
                  final rawMax = int.tryParse(maxCtrl.text.trim());
                  final safeMin = rawMin?.clamp(0, 999999999);
                  final safeMax = rawMax?.clamp(0, 999999999);
                  Navigator.of(context).pop((sort: draftSort, min: safeMin, max: safeMax));
                },
                child: const Text('Terapkan Filter'),
              ),
            ],
          ),
        );

    final result = screenWidth >= 680
        ? await showDialog<({ProductSort sort, int? min, int? max})>(
            context: context,
            builder: (ctx) {
              final maxH = MediaQuery.sizeOf(ctx).height * 0.88;
              return Dialog(
                insetPadding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                child: ConstrainedBox(
                  constraints: BoxConstraints(maxWidth: 460, maxHeight: maxH),
                  child: SingleChildScrollView(
                    child: StatefulBuilder(builder: (_, s) => content(s)),
                  ),
                ),
              );
            },
          )
        : await showModalBottomSheet<({ProductSort sort, int? min, int? max})>(
            context: context,
            isScrollControlled: true,
            builder: (ctx) => Padding(
              padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(ctx).bottom),
              child: StatefulBuilder(builder: (_, s) => SingleChildScrollView(child: content(s))),
            ),
          );

    minCtrl.dispose();
    maxCtrl.dispose();

    if (result != null) {
      setState(() {
        _sort = result.sort;
        _minPrice = result.min;
        _maxPrice = result.max;
        _page = 1;
      });
      unawaited(_search());
    }
  }

  @override
  Widget build(BuildContext context) {
    final maxPage = (_total / _limit).ceil().clamp(1, 999);
    final activeCat = _cats.where((c) => c.id == _categoryId).firstOrNull;
    final hasActiveFilter =
        activeCat != null || _minPrice != null || _maxPrice != null || _sort != ProductSort.terbaru;

    return RefreshIndicator(
      onRefresh: _search,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: ResponsiveContent(
          maxWidth: 1160,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Baris Search + Tombol Filter
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _q,
                      onChanged: _onQueryChanged,
                      onSubmitted: (_) {
                        _debounce?.cancel();
                        _page = 1;
                        unawaited(_search());
                      },
                      textInputAction: TextInputAction.search,
                      decoration: InputDecoration(
                        hintText: 'Cari produk (cth: geprek, buku, kamus)',
                        prefixIcon: const Icon(Icons.search, color: AppTheme.unidaBlue, size: 20),
                        suffixIcon: _q.text.isEmpty
                            ? null
                            : IconButton(
                                icon: const Icon(Icons.close, size: 18),
                                onPressed: () {
                                  _q.clear();
                                  _page = 1;
                                  unawaited(_search());
                                },
                              ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: hasActiveFilter ? AppTheme.unidaNavy : AppTheme.surface,
                      foregroundColor: hasActiveFilter ? AppTheme.unidaGold : AppTheme.unidaNavy,
                      side: BorderSide(
                        color: hasActiveFilter ? AppTheme.unidaNavy : AppTheme.borderStrong,
                      ),
                      minimumSize: const Size(0, 48),
                    ),
                    onPressed: _openFilterSheet,
                    icon: const Icon(Icons.tune, size: 18),
                    label: const Text('Filter'),
                  ),
                ],
              ),
              const SizedBox(height: 12),

              // Kategori Pill Chips
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: const Text('Semua'),
                        selected: _categoryId.isEmpty,
                        onSelected: (_) {
                          setState(() {
                            _categoryId = '';
                            _page = 1;
                          });
                          unawaited(_search());
                        },
                      ),
                    ),
                    for (final c in _cats)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(c.name),
                          selected: _categoryId == c.id,
                          onSelected: (_) {
                            setState(() {
                              _categoryId = _categoryId == c.id ? '' : c.id;
                              _page = 1;
                            });
                            unawaited(_search());
                          },
                        ),
                      ),
                  ],
                ),
              ),

              // Filter Aktif Dismissible Chips
              if (hasActiveFilter) ...[
                const SizedBox(height: 10),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    if (activeCat != null)
                      InputChip(
                        label: Text('Kategori: ${activeCat.name}'),
                        onDeleted: () {
                          setState(() {
                            _categoryId = '';
                            _page = 1;
                          });
                          unawaited(_search());
                        },
                      ),
                    if (_minPrice != null)
                      InputChip(
                        label: Text('Min ${formatIDR(_minPrice!)}'),
                        onDeleted: () {
                          setState(() {
                            _minPrice = null;
                            _page = 1;
                          });
                          unawaited(_search());
                        },
                      ),
                    if (_maxPrice != null)
                      InputChip(
                        label: Text('Max ${formatIDR(_maxPrice!)}'),
                        onDeleted: () {
                          setState(() {
                            _maxPrice = null;
                            _page = 1;
                          });
                          unawaited(_search());
                        },
                      ),
                    if (_sort != ProductSort.terbaru)
                      InputChip(
                        label: Text('Urutan: ${_sortLabels[_sort]}'),
                        onDeleted: () {
                          setState(() {
                            _sort = ProductSort.terbaru;
                            _page = 1;
                          });
                          unawaited(_search());
                        },
                      ),
                    TextButton(
                      onPressed: _resetAll,
                      style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
                      child: const Text('Reset Semua', style: TextStyle(fontSize: 12)),
                    ),
                  ],
                ),
              ],

              const SizedBox(height: 10),
              Text(
                '$_total produk ditemukan',
                style: const TextStyle(color: AppTheme.muted, fontSize: 12, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 12),

              if (_loading)
                const ProductGridSkeleton(count: 6)
              else if (_error != null)
                ErrorView(message: _error!, onRetry: _search)
              else if (_prods.isEmpty)
                EmptyState(
                  icon: Icons.search_off_rounded,
                  title: 'Produk Tidak Ditemukan',
                  description: 'Coba gunakan kata kunci lain atau hapus beberapa filter aktif.',
                  actionLabel: hasActiveFilter ? 'Reset Filter' : null,
                  onAction: hasActiveFilter ? _resetAll : null,
                )
              else ...[
                AdaptiveProductGrid(
                  products: _prods,
                  storeMap: _storeMap,
                  onTapProduct: (p) => unawaited(
                    Navigator.of(context).push<void>(
                      MaterialPageRoute<void>(
                        builder: (_) => ProductDetailScreen(productId: p.id),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 18),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    OutlinedButton(
                      onPressed: _page <= 1
                          ? null
                          : () {
                              setState(() => _page--);
                              unawaited(_search());
                            },
                      child: const Icon(Icons.chevron_left, size: 20),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Text(
                        'Halaman $_page / $maxPage',
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          color: AppTheme.unidaNavy,
                        ),
                      ),
                    ),
                    OutlinedButton(
                      onPressed: _page >= maxPage
                          ? null
                          : () {
                              setState(() => _page++);
                              unawaited(_search());
                            },
                      child: const Icon(Icons.chevron_right, size: 20),
                    ),
                  ],
                ),
              ],
              const SizedBox(height: 16),
            ],
          ),
        ),
      ),
    );
  }
}
