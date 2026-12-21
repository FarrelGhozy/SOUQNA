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
  final PageController _pageController = PageController();
  Timer? _timer;
  int _current = 0;

  @override
  void initState() {
    super.initState();
    _startAutoSlide();
  }

  void _goTo(int index) {
    final total = HeroBannerCarousel.slides.length;
    final target = (index + total) % total;
    if (_pageController.hasClients) {
      unawaited(
        _pageController.animateToPage(
          target,
          duration: const Duration(milliseconds: 550),
          curve: Curves.easeInOutCubic,
        ),
      );
    }
    if (target != _current) {
      setState(() => _current = target);
    }
    _startAutoSlide();
  }

  void _startAutoSlide() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 6), (_) {
      if (!mounted || !_pageController.hasClients) return;
      final next = (_current + 1) % HeroBannerCarousel.slides.length;
      unawaited(
        _pageController.animateToPage(
          next,
          duration: const Duration(milliseconds: 550),
          curve: Curves.easeInOutCubic,
        ),
      );
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final isWide = size.width >= 600;
    final isShort = size.width > size.height && size.height < 500;
    final textScale = MediaQuery.textScalerOf(context).scale(1.0).clamp(1.0, 1.35);
    // Tinggi konsisten antar slide & cukup aman untuk portrait, landscape, dan skala font besar.
    final totalHeight = (isShort ? 216.0 : (isWide ? 248.0 : 278.0)) * textScale;

    return ClipRRect(
      borderRadius: BorderRadius.circular(AppTheme.radiusLg),
      child: SizedBox(
        width: double.infinity,
        height: totalHeight,
        child: Stack(
          children: [
            PageView.builder(
              controller: _pageController,
              itemCount: HeroBannerCarousel.slides.length,
              onPageChanged: (idx) {
                setState(() => _current = idx);
                _startAutoSlide();
              },
              itemBuilder: (_, idx) {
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
                      // Ornamen geometris halus kanan bawah di dalam tiap slide agar tidak terpotong garis dots.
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
                          isShort ? 14 : (isWide ? 22 : 18),
                          isWide ? 28 : 18,
                          32,
                        ),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    s.tag,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: AppTheme.unidaGold,
                                      fontSize: 11,
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: 0.6,
                                    ),
                                  ),
                                ),
                                if (isWide) ...[
                                  const SizedBox(width: 8),
                                  Flexible(
                                    child: Text(
                                      '· ${s.badge}',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        color: Colors.white.withValues(alpha: 0.8),
                                        fontSize: 11,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                            SizedBox(height: isShort ? 6 : 8),
                            ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 620),
                              child: Text(
                                s.title,
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: isShort ? 19 : (isWide ? 24 : 18.5),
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
                                maxLines: isShort ? 1 : 2,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            SizedBox(height: isShort ? 10 : 14),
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
                                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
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
                                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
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
            // Pagination Dots overlay di area padding bawah slide agar tidak terpotong garis warna.
            Positioned(
              left: 0,
              right: 0,
              bottom: 12,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  for (var i = 0; i < HeroBannerCarousel.slides.length; i++)
                    GestureDetector(
                      onTap: () => _goTo(i),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 280),
                        curve: Curves.easeOutCubic,
                        margin: const EdgeInsets.symmetric(horizontal: 4),
                        width: i == _current ? 24 : 8,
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
