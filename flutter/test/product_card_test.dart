import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:flutter_test/flutter_test.dart';
import 'package:souqna/core/models/app_models.dart';
import 'package:souqna/shared/widgets/product_card.dart';
import 'package:souqna/shared/widgets/responsive_layout.dart';

void main() {
  late List<ProductMock> productsMock;

  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    final raw = await rootBundle.loadString('assets/mocks/products.json');
    productsMock = (jsonDecode(raw) as List)
        .whereType<Map<String, dynamic>>()
        .map(ProductMock.fromJson)
        .toList();
  });

  group('ProductCard & AdaptiveProductGrid Widget Tests', () {
    testWidgets('renders cleanly without overflow across phone, tablet, and desktop widths',
        (tester) async {
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      const sizes = <Size>[
        Size(360, 800),
        Size(390, 844),
        Size(412, 915),
        Size(768, 1024),
        Size(1024, 768),
        Size(1280, 800),
      ];

      for (final size in sizes) {
        tester.view.physicalSize = Size(size.width * 2, size.height * 2);
        tester.view.devicePixelRatio = 2.0;

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: SingleChildScrollView(
                child: ResponsiveContent(
                  maxWidth: 1160,
                  child: AdaptiveProductGrid(
                    products: productsMock.take(8).toList(),
                    storeMap: const {'store-01': 'Kantin Sehat UNIDA'},
                    onTapProduct: (_) {},
                  ),
                ),
              ),
            ),
          ),
        );

        await tester.pumpAndSettle();
        expect(
          tester.takeException(),
          isNull,
          reason: 'Must not overflow on viewport ${size.width}x${size.height}',
        );
        expect(find.byType(ProductCard), findsNWidgets(8));
      }
    });

    testWidgets('card displays rating, COD badge, store name, and snug spacing', (tester) async {
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      tester.view.physicalSize = const Size(390 * 2, 844 * 2);
      tester.view.devicePixelRatio = 2.0;

      final sampleProducts = productsMock.take(4).toList();
      sampleProducts[0] = sampleProducts[0].copyWith(rating: 4.9, reviewCount: 3);

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: ResponsiveContent(
                child: AdaptiveProductGrid(
                  products: sampleProducts,
                  storeMap: const {'store-01': 'UNIDA Gontor Press'},
                  onTapProduct: (_) {},
                ),
              ),
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.star_rounded), findsOneWidget);
      expect(find.text('4.9'), findsOneWidget);
      expect(find.text('(3)'), findsOneWidget);
      expect(find.text('Belum ada ulasan'), findsNWidgets(3));
      expect(find.byIcon(Icons.favorite_border), findsNWidgets(4));

      final storeRect = tester.getRect(find.text('UNIDA Gontor Press').first);
      final priceRect = tester.getRect(find.text('Rp12.000'));
      final gap = priceRect.top - storeRect.bottom;
      expect(gap, greaterThanOrEqualTo(0));
      expect(gap, lessThan(45.0));
    });
  });
}
