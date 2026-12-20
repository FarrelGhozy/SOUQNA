import 'dart:async';
import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class HeroSlideData {
  final String tag;
  final String badge;
  final String title;
  final String description;
  final String ctaText;
  final String? categoryId;
  final List<Color> gradient;

  const HeroSlideData({
    required this.tag,
    required this.badge,
    required this.title,
    required this.description,
    required this.ctaText,
    required this.gradient,
    this.categoryId,
  });
}

/// Banner carousel promo UNIDA Gontor (parity `HeroBannerCarousel.tsx`).
/// Adaptif & simetris di HP maupun Tablet/Web desktop.
class HeroBannerCarousel extends StatefulWidget {
  final void Function({String? categoryId, String? title}) onExplore;
  final VoidCallback? onOpenMerchant;

  const HeroBannerCarousel({
    super.key,
    required this.onExplore,
    this.onOpenMerchant,
  });

  static const slides = <HeroSlideData>[
    HeroSlideData(
      tag: 'PASAR DIGITAL KAMPUS UNIDA GONTOR',
      badge: '100% COD Tunai',
      title: 'Belanja Kebutuhan Kampus,\nBayar di Tempat (COD)',
      description:
          'Makanan berkah, buku kuliah, kebutuhan asrama, hingga merchandise resmi civitas.',
      ctaText: 'Mulai Belanja',
      gradient: [AppTheme.unidaNavy, AppTheme.unidaBlueHover, AppTheme.unidaBlue],
    ),
    HeroSlideData(
      tag: 'KULINER & KANTIN MAHASISWA',
      badge: 'Pilihan Populer',
      title: 'Pesan Makanan & Minuman\nSegar Tanpa Antre',
      description:
          'Pesan dari Kantin Sehat & Halal UNIDA. Bisa diambil di gerai atau diantar ke titik temu.',
      ctaText: 'Jelajahi Makanan',
      categoryId: 'cat-01',
      gradient: [AppTheme.unidaNavyDark, AppTheme.unidaNavy, AppTheme.unidaBlue],
    ),
    HeroSlideData(
      tag: 'BUKU & REFERENSI AKADEMIK',
      badge: 'Gratis Ambil di Gerai',
      title: 'Buku Kuliah, Kamus & Terbitan\nUNIDA Gontor Press',
      description:
          'Buku ajar Al-Jawhar, kamus Arab–Indonesia, dan literatur ke-Gontor-an langsung dari kampus.',
      ctaText: 'Jelajahi Buku',
      categoryId: 'cat-03',
      gradient: [AppTheme.unidaNavyDark, AppTheme.unidaBlueHover, AppTheme.unidaNavy],
    ),
  ];

  @override
  State<HeroBannerCarousel> createState() => _HeroBannerCarouselState();
}

class _HeroBannerCarouselState extends State<HeroBannerCarousel> {
  final PageController _controller = PageController();
  Timer? _timer;
  int _current = 0;

  @override
  void initState() {
    super.initState();
    _startAutoSlide();
  }

  void _startAutoSlide() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 6), (_) {
      if (!mounted || !_controller.hasClients) return;
      final next = (_current + 1) % HeroBannerCarousel.slides.length;
      unawaited(
        _controller.animateToPage(
          next,
          duration: const Duration(milliseconds: 350),
          curve: Curves.easeOutCubic,
        ),
      );
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final isWide = width >= 600;
    final bannerHeight = isWide ? 248.0 : 238.0;

    return ClipRRect(
      borderRadius: BorderRadius.circular(AppTheme.radiusLg),
      child: SizedBox(
        height: bannerHeight,
        width: double.infinity,
        child: Stack(
          children: [
            PageView.builder(
              controller: _controller,
              itemCount: HeroBannerCarousel.slides.length,
              onPageChanged: (idx) => setState(() => _current = idx),
              itemBuilder: (context, idx) {
                final s = HeroBannerCarousel.slides[idx];
                return Container(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: s.gradient,
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                  ),
                  child: Stack(
                    children: [
                      // Garis aksen emas tipis di bagian atas
                      Positioned(
                        top: 0,
                        left: 0,
                        right: 0,
                        child: Container(
                          height: 3,
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              colors: [
                                AppTheme.unidaGold,
                                AppTheme.unidaGold.withValues(alpha: 0.25),
                              ],
                            ),
                          ),
                        ),
                      ),
                      // Ornamen geometris halus kanan bawah
                      Positioned(
                        right: -50,
                        bottom: -60,
                        child: IgnorePointer(
                          child: Container(
                            width: isWide ? 260 : 190,
                            height: isWide ? 260 : 190,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: AppTheme.unidaGold.withValues(alpha: 0.12),
                            ),
                          ),
                        ),
                      ),
                      Padding(
                        padding: EdgeInsets.fromLTRB(
                          isWide ? 28 : 18,
                          isWide ? 24 : 18,
                          isWide ? 28 : 18,
                          36,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Wrap(
                              spacing: 8,
                              runSpacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: AppTheme.unidaGold.withValues(alpha: 0.18),
                                    borderRadius: BorderRadius.circular(AppTheme.radiusFull),
                                    border: Border.all(color: AppTheme.unidaGold),
                                  ),
                                  child: Text(
                                    s.tag,
                                    style: const TextStyle(
                                      color: AppTheme.unidaGold,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: 0.5,
                                    ),
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: Colors.white.withValues(alpha: 0.14),
                                    borderRadius: BorderRadius.circular(AppTheme.radiusFull),
                                  ),
                                  child: Text(
                                    s.badge,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 620),
                              child: Text(
                                s.title,
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: isWide ? 24 : 19,
                                  fontWeight: FontWeight.w800,
                                  height: 1.22,
                                ),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            const SizedBox(height: 6),
                            ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 560),
                              child: Text(
                                s.description,
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.88),
                                  fontSize: isWide ? 13 : 12,
                                  height: 1.35,
                                ),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            const SizedBox(height: 14),
                            Wrap(
                              spacing: 10,
                              runSpacing: 8,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                ElevatedButton(
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: AppTheme.unidaGold,
                                    foregroundColor: AppTheme.unidaNavy,
                                    minimumSize: const Size(0, 38),
                                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                                  ),
                                  onPressed: () => widget.onExplore(
                                    categoryId: s.categoryId,
                                    title: s.categoryId == null ? 'Semua Produk' : s.ctaText,
                                  ),
                                  child: Text(s.ctaText),
                                ),
                                if (idx == 0 && widget.onOpenMerchant != null)
                                  TextButton.icon(
                                    style: TextButton.styleFrom(
                                      foregroundColor: Colors.white,
                                      backgroundColor: Colors.white.withValues(alpha: 0.12),
                                      minimumSize: const Size(0, 38),
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                                      ),
                                    ),
                                    onPressed: widget.onOpenMerchant,
                                    icon: const Icon(Icons.storefront_outlined, size: 16),
                                    label: const Text('Buka Toko', style: TextStyle(fontSize: 12)),
                                  ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
            // Pagination Dots
            Positioned(
              left: 0,
              right: 0,
              bottom: 12,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  for (var i = 0; i < HeroBannerCarousel.slides.length; i++)
                    GestureDetector(
                      onTap: () => _controller.animateToPage(
                        i,
                        duration: const Duration(milliseconds: 280),
                        curve: Curves.easeOutCubic,
                      ),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 220),
                        margin: const EdgeInsets.symmetric(horizontal: 4),
                        width: i == _current ? 22 : 8,
                        height: 8,
                        decoration: BoxDecoration(
                          color: i == _current
                              ? AppTheme.unidaGold
                              : Colors.white.withValues(alpha: 0.42),
                          borderRadius: BorderRadius.circular(AppTheme.radiusFull),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
