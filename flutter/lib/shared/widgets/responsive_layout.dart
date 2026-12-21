import 'package:flutter/material.dart';
import '../../core/models/app_models.dart';
import 'product_card.dart';

/// Breakpoint responsif kanonik SOUQNA untuk HP, Tablet, dan Web Desktop.
class AppBreakpoints {
  AppBreakpoints._();

  static const double tablet = 600;
  static const double rail = 768;
  static const double railMinHeight = 520;
  static const double expanded = 840;
  static const double wide = 1200;

  static bool isCompact(double width) => width < tablet;
  static bool useRail(double width, [double? height]) =>
      width >= rail && (height == null || height >= railMinHeight);
  static bool isShortLandscape(double width, double height) =>
      width > height && height < 500;
  static bool isExpanded(double width) => width >= expanded;

  static double horizontalPadding(double width) {
    if (width >= wide) return 32;
    if (width >= tablet) return 24;
    return 14;
  }

  static int productColumns(double width) {
    if (width >= wide) return 5;
    if (width >= 900) return 4;
    if (width >= tablet) return 3;
    return 2;
  }
}

/// Membungkus isi layar agar selalu simetris/terpusat dan proporsional di HP, Tablet, & Web.
/// Mencegah kartu/form condong ke kiri/kanan atau melar berlebihan pada layar lebar.
class ResponsiveContent extends StatelessWidget {
  final Widget child;
  final double maxWidth;
  final EdgeInsetsGeometry? padding;

  const ResponsiveContent({
    super.key,
    required this.child,
    this.maxWidth = 1160,
    this.padding,
  });

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.sizeOf(context).width;
    final hPad = AppBreakpoints.horizontalPadding(screenWidth);
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: Padding(
          padding: padding ?? EdgeInsets.symmetric(horizontal: hPad, vertical: 14),
          child: SizedBox(width: double.infinity, child: child),
        ),
      ),
    );
  }
}

/// Grid produk adaptif dengan jumlah kolom & tinggi kartu proporsional di semua ukuran layar.
class AdaptiveProductGrid extends StatelessWidget {
  final List<ProductMock> products;
  final Map<String, String> storeMap;
  final ValueChanged<ProductMock> onTapProduct;
  final bool shrinkWrap;
  final ScrollPhysics? physics;

  const AdaptiveProductGrid({
    super.key,
    required this.products,
    required this.storeMap,
    required this.onTapProduct,
    this.shrinkWrap = true,
    this.physics = const NeverScrollableScrollPhysics(),
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth.isFinite
            ? constraints.maxWidth
            : MediaQuery.sizeOf(context).width;
        final cols = AppBreakpoints.productColumns(width);
        const spacing = 12.0;
        final cardWidth = (width - spacing * (cols - 1)) / cols;
        final imageHeight = cardWidth / 1.24;
        final textScale = MediaQuery.textScalerOf(context).scale(1.0).clamp(1.0, 1.35);
        // Ruang detail proporsional (rating + judul 2 baris + nama toko + harga + quick add).
        final detailHeight = 122.0 * textScale;
        final cardHeight = imageHeight + detailHeight;

        return GridView.builder(
          shrinkWrap: shrinkWrap,
          physics: physics,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: cols,
            mainAxisExtent: cardHeight,
            crossAxisSpacing: spacing,
            mainAxisSpacing: spacing,
          ),
          itemCount: products.length,
          itemBuilder: (_, idx) {
            final p = products[idx];
            return ProductCard(
              p: p,
              storeName: storeMap[p.storeId],
              onTap: () => onTapProduct(p),
            );
          },
        );
      },
    );
  }
}

/// Tata letak 2 kolom simetris untuk tablet landscape / web (`>= 840px`),
/// otomatis menumpuk vertikal rapi pada layar HP & tablet portrait.
class ResponsiveTwoPane extends StatelessWidget {
  final Widget primary;
  final Widget secondary;
  final int primaryFlex;
  final int secondaryFlex;
  final double gap;
  final double breakpoint;

  const ResponsiveTwoPane({
    super.key,
    required this.primary,
    required this.secondary,
    this.primaryFlex = 7,
    this.secondaryFlex = 5,
    this.gap = 20,
    this.breakpoint = AppBreakpoints.expanded,
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth >= breakpoint) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: primaryFlex, child: primary),
              SizedBox(width: gap),
              Expanded(flex: secondaryFlex, child: secondary),
            ],
          );
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            primary,
            SizedBox(height: gap),
            secondary,
          ],
        );
      },
    );
  }
}
