import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:souqna/app/bottom_nav.dart';
import 'package:souqna/core/auth/mock_auth.dart';
import 'package:souqna/core/config/app_config.dart';
import 'package:souqna/core/models/app_models.dart';
import 'package:souqna/features/auth/screens/login_screen.dart';
import 'package:souqna/features/auth/screens/register_screen.dart';
import 'package:souqna/features/catalog/screens/home_screen.dart';
import 'package:souqna/features/catalog/screens/search_screen.dart';
import 'package:souqna/shared/theme/app_theme.dart';
import 'package:souqna/shared/widgets/app_avatar.dart';
import 'package:souqna/shared/widgets/hero_banner_carousel.dart';
import 'package:souqna/shared/widgets/order_tracking_stepper.dart';
import 'package:souqna/shared/widgets/responsive_layout.dart';
import 'package:souqna/shared/widgets/status_badge.dart';

void main() {
  setUpAll(() async {
    await initializeDateFormatting('id_ID', null);
  });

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

    testWidgets('HeroBannerCarousel render tanpa overflow di matriks portrait, landscape, tablet, desktop', (tester) async {
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      const matrix = <Size>[
        Size(360, 800),
        Size(390, 844),
        Size(412, 915),
        Size(800, 360),
        Size(844, 390),
        Size(915, 412),
        Size(768, 1024),
        Size(1024, 768),
        Size(1280, 800),
      ];

      for (final size in matrix) {
        tester.view.physicalSize = Size(size.width * 2, size.height * 2);
        tester.view.devicePixelRatio = 2.0;

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.lightTheme,
            home: Scaffold(
              body: SingleChildScrollView(
                child: ResponsiveContent(
                  child: HeroBannerCarousel(
                    onExplore: ({categoryId, title}) {},
                    onOpenMerchant: () {},
                  ),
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
      await tester.pumpWidget(const SizedBox.shrink());
    });

    test('useRail dan isShortLandscape memisahkan HP landscape dari tablet/desktop', () {
      expect(AppBreakpoints.useRail(800, 360), isFalse);
      expect(AppBreakpoints.useRail(844, 390), isFalse);
      expect(AppBreakpoints.useRail(915, 412), isFalse);
      expect(AppBreakpoints.useRail(768, 1024), isTrue);
      expect(AppBreakpoints.useRail(1024, 768), isTrue);
      expect(AppBreakpoints.useRail(1280, 800), isTrue);

      expect(AppBreakpoints.isShortLandscape(800, 360), isTrue);
      expect(AppBreakpoints.isShortLandscape(844, 390), isTrue);
      expect(AppBreakpoints.isShortLandscape(915, 412), isTrue);
      expect(AppBreakpoints.isShortLandscape(390, 844), isFalse);
      expect(AppBreakpoints.isShortLandscape(1024, 768), isFalse);
      expect(AppBreakpoints.isShortLandscape(1280, 800), isFalse);
    });
  });

  group('Anti-overflow Screen Matrix (Portrait & Landscape)', () {
    setUp(() async {
      SharedPreferences.setMockInitialValues(<String, Object>{});
      AppConfig.setMockMode(true);
      await MockAuth.instance.logout();
    });

    testWidgets('BottomNav memakai BottomNavigationBar di HP landscape dan NavigationRail di desktop', (tester) async {
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      const cases = <(Size, bool)>[
        (Size(360, 800), false),
        (Size(390, 844), false),
        (Size(800, 360), false),
        (Size(844, 390), false),
        (Size(915, 412), false),
        (Size(768, 1024), true),
        (Size(1024, 768), true),
        (Size(1280, 800), true),
      ];

      for (final (size, expectRail) in cases) {
        tester.view.physicalSize = Size(size.width * 2, size.height * 2);
        tester.view.devicePixelRatio = 2.0;

        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.lightTheme,
            home: const BottomNav(),
          ),
        );
        await tester.pump(const Duration(seconds: 1));

        expect(
          find.byType(NavigationRail),
          expectRail ? findsOneWidget : findsNothing,
          reason: 'NavigationRail mismatch at $size',
        );
        expect(
          find.byType(BottomNavigationBar),
          expectRail ? findsNothing : findsOneWidget,
          reason: 'BottomNavigationBar mismatch at $size',
        );
        expect(
          tester.takeException(),
          isNull,
          reason: 'BottomNav overflow at $size',
        );
      }
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('HomeScreen, SearchScreen, LoginScreen, RegisterScreen bebas overflow di HP landscape', (tester) async {
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final screens = <(String, Widget)>[
        ('HomeScreen', HomeScreen(onOpenTab: (_) {})),
        ('SearchScreen', const SearchScreen()),
        ('LoginScreen', const LoginScreen()),
        ('RegisterScreen', const RegisterScreen()),
      ];

      const sizes = <Size>[
        Size(800, 360),
        Size(844, 390),
        Size(915, 412),
        Size(390, 844),
        Size(1280, 800),
      ];

      for (final (name, widget) in screens) {
        for (final size in sizes) {
          tester.view.physicalSize = Size(size.width * 2, size.height * 2);
          tester.view.devicePixelRatio = 2.0;

          await tester.pumpWidget(
            MaterialApp(
              theme: AppTheme.lightTheme,
              home: Scaffold(body: widget),
            ),
          );
          await tester.pump(const Duration(seconds: 1));

          expect(
            tester.takeException(),
            isNull,
            reason: '$name overflow at $size',
          );
        }
      }
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });
}
