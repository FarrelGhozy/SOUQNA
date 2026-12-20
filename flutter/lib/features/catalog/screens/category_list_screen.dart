import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import 'search_screen.dart';

/// Daftar kategori responsif (1 kolom HP, 2 kolom tablet, 3 kolom desktop).
class CategoryListScreen extends StatefulWidget {
  const CategoryListScreen({super.key});

  @override
  State<CategoryListScreen> createState() => _CategoryListScreenState();
}

class _CategoryListScreenState extends State<CategoryListScreen> {
  final _api = ApiClient.instance;
  bool _loading = true;
  String? _error;
  List<Category> _cats = const [];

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
      final list = await _api.getCategories();
      if (mounted) setState(() => _cats = list);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  IconData _iconForSlug(String slug) {
    final s = slug.toLowerCase();
    if (s.contains('makan') || s.contains('kuliner')) return Icons.restaurant_outlined;
    if (s.contains('minum') || s.contains('kopi')) return Icons.local_cafe_outlined;
    if (s.contains('buku') || s.contains('akademik')) return Icons.menu_book_outlined;
    if (s.contains('fashion') || s.contains('busana')) return Icons.checkroom_outlined;
    if (s.contains('asrama') || s.contains('harian')) return Icons.cleaning_services_outlined;
    if (s.contains('jasa') || s.contains('cetak')) return Icons.print_outlined;
    return Icons.category_outlined;
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const SingleChildScrollView(
        child: ResponsiveContent(
          maxWidth: 1080,
          child: Column(
            children: [
              SkeletonBox(width: double.infinity, height: 76, radius: AppTheme.radiusMd),
              SizedBox(height: 12),
              SkeletonBox(width: double.infinity, height: 76, radius: AppTheme.radiusMd),
              SizedBox(height: 12),
              SkeletonBox(width: double.infinity, height: 76, radius: AppTheme.radiusMd),
            ],
          ),
        ),
      );
    }
    if (_error != null) return ErrorView(message: _error!, onRetry: _load);
    if (_cats.isEmpty) {
      return const EmptyState(
        icon: Icons.category_outlined,
        title: 'Belum Ada Kategori',
        description: 'Kategori produk kampus akan tampil di sini.',
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: ResponsiveContent(
          maxWidth: 1080,
          child: LayoutBuilder(
            builder: (_, constraints) {
              final w = constraints.maxWidth;
              final cols = w >= 900 ? 3 : (w >= 600 ? 2 : 1);
              return GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: _cats.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: cols,
                  crossAxisSpacing: 12,
                  mainAxisSpacing: 12,
                  mainAxisExtent: 86,
                ),
                itemBuilder: (_, i) {
                  final c = _cats[i];
                  return Card(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                      onTap: () => unawaited(
                        Navigator.of(context).push<void>(
                          MaterialPageRoute<void>(
                            builder: (_) => Scaffold(
                              appBar: AppBar(
                                flexibleSpace: AppTheme.topBarFlexibleSpace,
                                title: Text(c.name),
                              ),
                              body: SearchScreen(initialCategoryId: c.id),
                            ),
                          ),
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: AppTheme.infoSoft,
                                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                              ),
                              child: Icon(_iconForSlug(c.slug), color: AppTheme.unidaBlue, size: 22),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(
                                    c.name,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      fontSize: 14,
                                      color: AppTheme.unidaNavy,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    c.description.isNotEmpty
                                        ? c.description
                                        : 'Jelajahi produk ${c.name}',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontSize: 12, color: AppTheme.muted),
                                  ),
                                ],
                              ),
                            ),
                            const Icon(Icons.chevron_right, color: AppTheme.muted),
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
    );
  }
}
