import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../../app/bottom_nav.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/state/app_state.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/souqna_logo.dart';

/// Splash Screen resmi SOUQNA — preloading sesi (Mock / Better Auth) & state global.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _fade;
  late final Animation<double> _scale;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 520),
    );
    _fade = CurvedAnimation(parent: _controller, curve: Curves.easeOut);
    _scale = Tween<double>(begin: 0.92, end: 1.0).animate(
      CurvedAnimation(parent: _controller, curve: Curves.easeOutCubic),
    );
    unawaited(_controller.forward());
    unawaited(_bootstrap());
  }

  Future<void> _bootstrap() async {
    final started = DateTime.now();
    try {
      await MockAuth.instance.ensureLoaded();
      if (AppConfig.useMock) {
        await ApiClient.ensureMocksLoaded();
      } else {
        // Restore sesi Better Auth (di Web otomatis ikut cek cookie `/auth/get-session`).
        await ApiClient.instance.getMe();
      }
      if (MockAuth.instance.session.value != null) {
        await Future.wait<void>([
          CartState.instance.refresh(),
          WishlistState.instance.refresh(force: true),
          ChatState.instance.refreshUnread(),
        ]);
      }
    } catch (_) {}

    final elapsed = DateTime.now().difference(started).inMilliseconds;
    const minSplashMs = kIsWeb ? 300 : 750;
    if (elapsed < minSplashMs) {
      await Future<void>.delayed(Duration(milliseconds: minSplashMs - elapsed));
    }
    if (!mounted) return;
    final oauthError = kIsWeb && Uri.base.queryParameters['error'] == 'oauth';
    await Navigator.of(context).pushReplacement<void, void>(
      PageRouteBuilder<void>(
        pageBuilder: (_, _, _) => BottomNav(initialOauthError: oauthError),
        transitionsBuilder: (_, anim, _, child) => FadeTransition(opacity: anim, child: child),
        transitionDuration: const Duration(milliseconds: 220),
      ),
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.unidaNavy,
      body: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [AppTheme.unidaNavyDark, AppTheme.unidaNavy, AppTheme.unidaBlue],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: FadeTransition(
              opacity: _fade,
              child: ScaleTransition(
                scale: _scale,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const SouqnaLogo(
                        size: SouqnaLogoSize.lg,
                        isDark: true,
                      ),
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                        decoration: BoxDecoration(
                          color: AppTheme.unidaGold.withValues(alpha: 0.16),
                          borderRadius: BorderRadius.circular(AppTheme.radiusFull),
                          border: Border.all(color: AppTheme.unidaGold.withValues(alpha: 0.65)),
                        ),
                        child: const Text(
                          'PASAR CIVITAS UNIDA GONTOR',
                          style: TextStyle(
                            color: AppTheme.unidaGold,
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.9,
                          ),
                        ),
                      ),
                      const SizedBox(height: 36),
                      const SizedBox(
                        width: 24,
                        height: 24,
                        child: CircularProgressIndicator(
                          strokeWidth: 2.4,
                          valueColor: AlwaysStoppedAnimation<Color>(AppTheme.unidaGold),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
