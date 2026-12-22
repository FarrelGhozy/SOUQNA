import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/state/app_state.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/souqna_logo.dart';
import 'register_screen.dart';
import 'reset_password_screen.dart';

/// Portal Masuk Civitas Kampus — Better Auth + Google OAuth + Demo Switcher (khusus mock).
/// Layout responsif simetris: 1 kolom terpusat di HP, split 2 kolom di Tablet/Web `>= 840px`.
class LoginScreen extends StatefulWidget {
  final String? notice;
  const LoginScreen({super.key, this.notice});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _obscurePassword = true;
  bool _busy = false;
  bool _googleBusy = false;
  String? _err;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _hydrateAfterAuth() async {
    await Future.wait<void>([
      CartState.instance.refresh(),
      WishlistState.instance.refresh(force: true),
      ChatState.instance.refreshUnread(),
    ]);
  }

  Future<void> _run(Future<void> Function() fn) async {
    setState(() {
      _err = null;
      _busy = true;
    });
    try {
      await fn();
      await _hydrateAfterAuth();
      if (mounted && Navigator.of(context).canPop()) {
        Navigator.of(context).pop();
      }
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _handleEmailLogin() async {
    final email = _email.text.trim();
    final pass = _password.text;
    if (email.isEmpty || !_auth.validEmail(email)) {
      setState(() => _err = 'Masukkan alamat email kampus yang valid.');
      return;
    }
    if (pass.isEmpty) {
      setState(() => _err = 'Kata sandi wajib diisi.');
      return;
    }
    await _run(() => _api.login(email, pass));
  }

  Future<void> _handleGoogleLogin() async {
    setState(() {
      _googleBusy = true;
      _err = null;
    });
    try {
      if (kIsWeb) {
        await _api.startGoogleOAuth();
        if (mounted) {
          AppToast.info(context, 'Lanjutkan pemilihan akun Google di browser.');
        }
        return;
      }

      final user = await _api.signInWithGoogleNative();
      if (user == null) return; // Pengguna membatalkan bottom-sheet Google
      await _hydrateAfterAuth();
      if (!mounted) return;
      AppToast.success(context, 'Selamat datang, ${user.fullName}!');
      if (Navigator.of(context).canPop()) {
        Navigator.of(context).pop();
      }
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _googleBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isMock = AppConfig.useMock;

    final compactBrandPanel = Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [AppTheme.unidaNavyDark, AppTheme.unidaNavy, AppTheme.unidaBlue],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(AppTheme.radiusLg),
      ),
      alignment: Alignment.center,
      child: const SouqnaLogo(size: SouqnaLogoSize.md, isDark: true),
    );

    final brandPanel = Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [AppTheme.unidaNavyDark, AppTheme.unidaNavy, AppTheme.unidaBlue],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(AppTheme.radiusLg),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const SouqnaLogo(
            size: SouqnaLogoSize.md,
            isDark: true,
            subtext: 'UNIDA Gontor',
          ),
          const SizedBox(height: 18),
          const Text(
            'Masuk ke Akun Kampus',
            style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          Text(
            'Belanja kebutuhan kuliah, makanan kantin, dan produk civitas UNIDA Gontor dengan pembayaran COD amanah.',
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.86),
              fontSize: 13,
              height: 1.45,
            ),
          ),
          const SizedBox(height: 18),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _chip(Icons.handshake_outlined, 'COD Kampus'),
              _chip(Icons.verified_user_outlined, 'Civitas Terverifikasi'),
              _chip(Icons.lock_outline, 'Better Auth'),
            ],
          ),
        ],
      ),
    );

    final formPanel = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.notice != null) ...[
          AppAlert.warning(widget.notice!),
          const SizedBox(height: 12),
        ],
        if (_err != null) ...[
          AppAlert.danger(_err!),
          const SizedBox(height: 12),
        ],
        Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Alamat Email Kampus',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(
                    hintText: 'nama@kampus.ac.id',
                    prefixIcon: Icon(Icons.alternate_email, size: 20, color: AppTheme.unidaBlue),
                  ),
                ),
                const SizedBox(height: 14),
                const Text(
                  'Kata Sandi',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: _password,
                  obscureText: _obscurePassword,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => unawaited(_handleEmailLogin()),
                  decoration: InputDecoration(
                    hintText: 'Masukkan kata sandi akun',
                    helperText: isMock ? 'Kata sandi akun demo: password123' : null,
                    prefixIcon: const Icon(Icons.lock_outline, size: 20, color: AppTheme.unidaBlue),
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscurePassword ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                        size: 20,
                      ),
                      onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                    ),
                  ),
                ),
                const SizedBox(height: 18),
                ElevatedButton(
                  onPressed: (_busy || _googleBusy) ? null : _handleEmailLogin,
                  child: Text(_busy ? 'Memproses...' : 'Masuk Sekarang'),
                ),
                const SizedBox(height: 14),
                const Row(
                  children: [
                    Expanded(child: Divider()),
                    Padding(
                      padding: EdgeInsets.symmetric(horizontal: 10),
                      child: Text('atau', style: TextStyle(fontSize: 12, color: AppTheme.muted)),
                    ),
                    Expanded(child: Divider()),
                  ],
                ),
                const SizedBox(height: 14),
                OutlinedButton.icon(
                  onPressed: (isMock || _busy || _googleBusy) ? null : _handleGoogleLogin,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: isMock ? AppTheme.muted : AppTheme.unidaNavy,
                    backgroundColor: AppTheme.surface,
                    minimumSize: const Size(double.infinity, 46),
                  ),
                  icon: Image.asset(
                    'assets/images/google-logo.png',
                    width: 20,
                    height: 20,
                    errorBuilder: (_, _, _) => const Icon(Icons.account_circle_outlined, size: 20),
                  ),
                  label: _googleBusy
                      ? const Text('Membuka Google...')
                      : Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Flexible(
                              child: Text(
                                'Masuk dengan Google',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            if (isMock) ...[
                              const SizedBox(width: 6),
                              const Text(
                                '· Segera',
                                style: TextStyle(
                                  fontSize: 11,
                                  color: AppTheme.muted,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ],
                        ),
                ),
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.center,
                  child: TextButton(
                    onPressed: () => unawaited(
                      Navigator.of(context).push<void>(
                        MaterialPageRoute<void>(builder: (_) => const ResetPasswordScreen()),
                      ),
                    ),
                    child: const Text('Lupa kata sandi?', style: TextStyle(fontSize: 12.5)),
                  ),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Belum punya akun civitas?',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12.5, color: AppTheme.muted),
                ),
                const SizedBox(height: 8),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.unidaGold,
                    foregroundColor: AppTheme.unidaNavy,
                    minimumSize: const Size(double.infinity, 46),
                  ),
                  onPressed: () => unawaited(
                    Navigator.of(context).push<void>(
                      MaterialPageRoute<void>(builder: (_) => const RegisterScreen()),
                    ),
                  ),
                  child: const Text(
                    'Daftar Akun Baru',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
          ),
        ),
        if (isMock) ...[
          const SizedBox(height: 18),
          const Text(
            'Masuk Cepat Akun Demo (Mode Mock)',
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 13.5,
              color: AppTheme.unidaNavy,
            ),
          ),
          const SizedBox(height: 8),
          _roleTile(
            role: 'buyer',
            name: 'Budi Pembeli',
            email: 'budi@kampus.ac.id',
            label: 'Pembeli (Mahasiswa)',
            icon: Icons.school_outlined,
            color: AppTheme.unidaBlue,
          ),
          const SizedBox(height: 8),
          _roleTile(
            role: 'merchant',
            name: 'Siti Kantin',
            email: 'siti@kantin.id',
            label: 'Kantin Sehat & Halal UNIDA (Merchant)',
            icon: Icons.storefront,
            color: AppTheme.unidaNavy,
          ),
          const SizedBox(height: 8),
          _roleTile(
            role: 'admin',
            name: 'Admin Souqna',
            email: 'admin@souqna.id',
            label: 'Pengelola Sistem (Admin)',
            icon: Icons.admin_panel_settings_outlined,
            color: AppTheme.warning,
          ),
        ],
      ],
    );

    return SingleChildScrollView(
      child: LayoutBuilder(
        builder: (context, constraints) {
          final wide = constraints.maxWidth >= AppBreakpoints.expanded;
          return ResponsiveContent(
            maxWidth: wide ? 920 : 480,
            child: wide
                ? Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Expanded(flex: 5, child: brandPanel),
                      const SizedBox(width: 24),
                      Expanded(flex: 6, child: formPanel),
                    ],
                  )
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      compactBrandPanel,
                      const SizedBox(height: 16),
                      formPanel,
                    ],
                  ),
          );
        },
      ),
    );
  }

  Widget _chip(IconData icon, String label) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, color: AppTheme.unidaGold, size: 14),
          const SizedBox(width: 5),
          Text(
            label,
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.88),
              fontSize: 11.5,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      );

  Widget _roleTile({
    required String role,
    required String name,
    required String email,
    required String label,
    required IconData icon,
    required Color color,
  }) =>
      Card(
        child: ListTile(
          onTap: _busy ? null : () => unawaited(_run(() => _api.loginAs(role))),
          leading: Icon(icon, color: color, size: 24),
          title: Text(name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
          subtitle: Text('$label · $email', style: const TextStyle(fontSize: 12, color: AppTheme.muted)),
          trailing: const Icon(Icons.chevron_right, size: 18, color: AppTheme.muted),
        ),
      );
}
