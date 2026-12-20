import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:souqna/core/models/app_models.dart';
import 'package:souqna/shared/widgets/app_avatar.dart';
import 'package:souqna/shared/widgets/hero_banner_carousel.dart';
import 'package:souqna/shared/widgets/order_tracking_stepper.dart';
import 'package:souqna/shared/widgets/responsive_layout.dart';
import 'package:souqna/shared/widgets/status_badge.dart';

void main() {
  group('OrderTrackingStepper & StatusBadge', () {
    testWidgets('menampilkan 4 tahap COD dan label menerima/menunggu lunas', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: Padding(
              padding: EdgeInsets.all(16),
              child: OrderTrackingStepper(
                status: 'received_by_buyer',
                method: FulfillmentMethod.merchantDelivery,
              ),
            ),
          ),
        ),
      );

      expect(find.text('Tahap 4 dari 4'), findsOneWidget);
      expect(
        find.textContaining('menunggu konfirmasi uang tunai'),
        findsOneWidget,
      );
    });

    testWidgets('menampilkan banner pembatalan untuk status cancelled/rejected', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: OrderTrackingStepper(
              status: 'cancelled',
              method: FulfillmentMethod.pickup,
            ),
          ),
        ),
      );

      expect(find.text('Pesanan Ini Telah Dibatalkan'), findsOneWidget);
    });

    testWidgets('StatusBadge memakai label Bahasa Indonesia bukan enum mentah', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Column(
              children: [
                StatusBadge.orderStatus('received_by_buyer'),
                StatusBadge.productStatus('draft'),
                StatusBadge.deliveryMethod('merchant_delivery'),
                StatusBadge.storeStatus('inactive'),
              ],
            ),
          ),
        ),
      );

      expect(find.text('Diterima, menunggu pelunasan'), findsOneWidget);
      expect(find.text('Draf'), findsOneWidget);
      expect(find.text('Diantar merchant'), findsOneWidget);
      expect(find.text('Nonaktif'), findsOneWidget);
    });

    test('AppAvatar.resolveLocalAsset memetakan path lokal dan URL S3 avatar SVG ke PNG', () {
      expect(
        AppAvatar.resolveLocalAsset('/images/avatars/avatar-student-m1.svg'),
        'assets/images/avatars/avatar-student-m1.png',
      );
      expect(
        AppAvatar.resolveLocalAsset(
          'http://sr-farrel-myserver.mesh-net.unida.gontor.ac.id:9000/souqna-media/avatars/avatar-student-f1.svg',
        ),
        'assets/images/avatars/avatar-student-f1.png',
      );
      expect(
        AppAvatar.resolveLocalAsset('https://lh3.googleusercontent.com/a/photo.png'),
        isNull,
      );
    });
  });

  group('ResponsiveLayout & HeroBannerCarousel', () {
    test('kolom grid adaptif sesuai breakpoint HP/tablet/desktop', () {
      expect(AppBreakpoints.productColumns(360), 2);
      expect(AppBreakpoints.productColumns(412), 2);
      expect(AppBreakpoints.productColumns(768), 3);
      expect(AppBreakpoints.productColumns(1024), 4);
      expect(AppBreakpoints.productColumns(1280), 5);
    });

    testWidgets('ResponsiveContent selalu terpusat simetris di tablet & desktop', (tester) async {
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      tester.view.physicalSize = const Size(1280 * 2, 800 * 2);
      tester.view.devicePixelRatio = 2.0;

      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: ResponsiveContent(
              maxWidth: 760,
              child: Card(key: Key('center-card'), child: SizedBox(height: 80)),
            ),
          ),
        ),
      );

      final rect = tester.getRect(find.byKey(const Key('center-card')));
      final leftMargin = rect.left;
      final rightMargin = 1280 - rect.right;
      expect((leftMargin - rightMargin).abs(), lessThan(1.0));
    });

    testWidgets('HeroBannerCarousel render tanpa overflow di 360px dan 1024px', (tester) async {
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      for (final size in const [Size(360, 800), Size(1024, 768)]) {
        tester.view.physicalSize = Size(size.width * 2, size.height * 2);
        tester.view.devicePixelRatio = 2.0;

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: ResponsiveContent(
                child: HeroBannerCarousel(
                  onExplore: ({categoryId, title}) {},
                  onOpenMerchant: () {},
                ),
              ),
            ),
          ),
        );
        await tester.pump();
        expect(
          tester.takeException(),
          isNull,
          reason: 'HeroBannerCarousel overflow at $size',
        );
      }
    });
  });
}
