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
  Timer? _timer;
  int _current = 0;
  int _direction = 1;

  @override
  void initState() {
    super.initState();
    _startAutoSlide();
  }

  void _goTo(int index) {
    final total = HeroBannerCarousel.slides.length;
    final target = (index + total) % total;
    if (target == _current) return;
    setState(() {
      _direction = target > _current ? 1 : -1;
      _current = target;
    });
    _startAutoSlide();
  }

  void _startAutoSlide() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 6), (_) {
      if (!mounted) return;
      _goTo(_current + 1);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final isWide = width >= 600;
    final s = HeroBannerCarousel.slides[_current];

    return ClipRRect(
      borderRadius: BorderRadius.circular(AppTheme.radiusLg),
      child: GestureDetector(
        onHorizontalDragEnd: (details) {
          final v = details.primaryVelocity ?? 0;
          if (v < -250) {
            _goTo(_current + 1);
          } else if (v > 250) {
            _goTo(_current - 1);
          }
        },
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOutCubic,
          width: double.infinity,
          constraints: BoxConstraints(minHeight: isWide ? 248.0 : 228.0),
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
              // Konten dinamis + pagination dots agar tidak pernah overflow/menimpa dots
              Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  AnimatedSize(
                    duration: const Duration(milliseconds: 240),
                    curve: Curves.easeOutCubic,
                    alignment: Alignment.topCenter,
                    child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 280),
                      switchInCurve: Curves.easeOutCubic,
                      switchOutCurve: Curves.easeInCubic,
                      transitionBuilder: (child, animation) {
                        final offset = Tween<Offset>(
                          begin: Offset(0.06 * _direction, 0),
                          end: Offset.zero,
                        ).animate(animation);
                        return FadeTransition(
                          opacity: animation,
                          child: SlideTransition(position: offset, child: child),
                        );
                      },
                      child: Padding(
                        key: ValueKey<int>(_current),
                        padding: EdgeInsets.fromLTRB(
                          isWide ? 28 : 18,
                          isWide ? 24 : 18,
                          isWide ? 28 : 18,
                          14,
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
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
                                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                                  ),
                                  onPressed: () => widget.onExplore(
                                    categoryId: s.categoryId,
                                    title: s.categoryId == null ? 'Semua Produk' : s.ctaText,
                                  ),
                                  child: Text(s.ctaText),
                                ),
                                if (_current == 0 && widget.onOpenMerchant != null)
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
                    ),
                  ),
                  // Pagination Dots
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12, top: 2),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        for (var i = 0; i < HeroBannerCarousel.slides.length; i++)
                          GestureDetector(
                            onTap: () => _goTo(i),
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
            ],
          ),
        ),
      ),
    );
  }
}
