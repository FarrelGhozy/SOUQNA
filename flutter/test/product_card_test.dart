import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:flutter_test/flutter_test.dart';
import 'package:souqna/core/models/app_models.dart';
import 'package:souqna/shared/widgets/product_card.dart';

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

  group('ProductCard Widget Tests', () {
    testWidgets('renders properly without overflow on various phone widths', (tester) async {
      for (final width in [360.0, 390.0, 412.0]) {
        tester.view.physicalSize = Size(width * 2, 844 * 2);
        tester.view.devicePixelRatio = 2.0;

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Padding(
                padding: const EdgeInsets.all(14),
                child: GridView.builder(
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    childAspectRatio: 0.70,
                    crossAxisSpacing: 10,
                    mainAxisSpacing: 10,
                  ),
                  itemCount: productsMock.length.clamp(0, 6),
                  itemBuilder: (_, idx) => ProductCard(
                    p: productsMock[idx],
                    storeName: 'UNIDA Gontor Press',
                  ),
                ),
              ),
            ),
          ),
        );

        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: 'Must not throw layout overflow on width $width');
        expect(find.byType(ProductCard), findsNWidgets(6));
      }
    });

    testWidgets('proportions and gap between store and price are snug and well-balanced', (tester) async {
      tester.view.physicalSize = const Size(390 * 2, 844 * 2);
      tester.view.devicePixelRatio = 2.0;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Padding(
              padding: const EdgeInsets.all(14),
              child: GridView.builder(
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  childAspectRatio: 0.70,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                ),
                itemCount: 4,
                itemBuilder: (_, idx) => ProductCard(
                  p: productsMock[idx],
                  storeName: 'UNIDA Gontor Press',
                ),
              ),
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();

      final firstCard = find.byType(ProductCard).first;
      final cardSize = tester.getSize(firstCard);

      // Card height should be around ~250px on 390px phone, NOT 270px+
      expect(cardSize.height, lessThan(255.0));
      expect(cardSize.height, greaterThan(245.0));

      final storeFinder = find.text('UNIDA Gontor Press').first;
      final storeRect = tester.getRect(storeFinder);
      final priceFinder = find.text('Rp12.000');
      final priceRect = tester.getRect(priceFinder);

      final gap = priceRect.top - storeRect.bottom;
      // Gap should be snug (< 25px) instead of the previous ~60px
      expect(gap, lessThan(25.0));
    });
  });
}
