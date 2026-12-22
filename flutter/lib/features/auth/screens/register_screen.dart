import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/state/app_state.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/souqna_logo.dart';
import 'login_screen.dart';

/// Form Pendaftaran Civitas Akademika — responsif HP (1 kolom) & Tablet/Web (split 2 kolom).
class RegisterScreen extends StatefulWidget {
  final VoidCallback? onSwitchToLogin;
  const RegisterScreen({super.key, this.onSwitchToLogin});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();

  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  bool _busy = false;
  String? _err;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _handleRegister() async {
    final name = _name.text.trim();
    final email = _email.text.trim();
    final pass = _password.text;
    final confirm = _confirm.text;

    if (name.isEmpty) {
      setState(() => _err = 'Nama lengkap wajib diisi.');
      return;
    }
    if (email.isEmpty || !_auth.validEmail(email)) {
      setState(() => _err = 'Format email tidak valid.');
      return;
    }
    if (pass.length < 6) {
      setState(() => _err = 'Kata sandi minimal 6 karakter.');
      return;
    }
    if (pass != confirm) {
      setState(() => _err = 'Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setState(() {
      _err = null;
      _busy = true;
    });

    try {
      await _api.register(name, email, pass);
      await Future.wait<void>([
        CartState.instance.refresh(),
        WishlistState.instance.refresh(force: true),
        ChatState.instance.refreshUnread(),
      ]);
      if (!mounted) return;
      AppToast.success(context, 'Pendaftaran akun civitas berhasil.');
      if (Navigator.of(context).canPop()) {
        Navigator.of(context).pop();
      }
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _backToLogin() {
    if (widget.onSwitchToLogin != null) {
      widget.onSwitchToLogin!();
    } else if (Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
    } else {
      unawaited(
        Navigator.of(context).push<void>(
          MaterialPageRoute<void>(
            builder: (_) => Scaffold(
              appBar: AppBar(
                flexibleSpace: AppTheme.topBarFlexibleSpace,
                title: const Text('Masuk Akun'),
              ),
              body: const LoginScreen(),
            ),
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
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
          const SouqnaLogo(size: SouqnaLogoSize.md, isDark: true, subtext: 'UNIDA Gontor'),
          const SizedBox(height: 16),
          const Text(
            'Daftar Akun Baru',
            style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 6),
          Text(
            'Daftarkan identitas civitas akademika UNIDA Gontor untuk belanja atau membuka toko kampus.',
            style: TextStyle(color: Colors.white.withValues(alpha: 0.86), fontSize: 13, height: 1.45),
          ),
        ],
      ),
    );

    final formPanel = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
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
                const Text('Nama Lengkap', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                const SizedBox(height: 8),
                TextField(
                  controller: _name,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(
                    hintText: 'Contoh: Ahmad Fauzan',
                    prefixIcon: Icon(Icons.person_outline, size: 20, color: AppTheme.unidaBlue),
                  ),
                ),
                const SizedBox(height: 14),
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
                const Text('Kata Sandi', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                const SizedBox(height: 8),
                TextField(
                  controller: _password,
                  obscureText: _obscurePassword,
                  textInputAction: TextInputAction.next,
                  decoration: InputDecoration(
                    hintText: 'Minimal 6 karakter',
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
                const SizedBox(height: 14),
                const Text(
                  'Konfirmasi Kata Sandi',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: _confirm,
                  obscureText: _obscureConfirm,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => unawaited(_handleRegister()),
                  decoration: InputDecoration(
                    hintText: 'Ulangi kata sandi di atas',
                    prefixIcon: const Icon(Icons.lock_outline, size: 20, color: AppTheme.unidaBlue),
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscureConfirm ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                        size: 20,
                      ),
                      onPressed: () => setState(() => _obscureConfirm = !_obscureConfirm),
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                ElevatedButton(
                  onPressed: _busy ? null : _handleRegister,
                  child: Text(_busy ? 'Memproses Pendaftaran...' : 'Daftar Akun Baru'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Wrap(
          alignment: WrapAlignment.center,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            const Text('Sudah memiliki akun?', style: TextStyle(color: AppTheme.muted, fontSize: 13)),
            TextButton(
              onPressed: _backToLogin,
              child: const Text('Masuk di sini', style: TextStyle(fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      ],
    );

    final body = SingleChildScrollView(
      child: LayoutBuilder(
        builder: (_, constraints) {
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

    return Navigator.of(context).canPop()
        ? Scaffold(
            appBar: AppBar(
              flexibleSpace: AppTheme.topBarFlexibleSpace,
              title: const Text('Daftar Akun Baru'),
            ),
            body: body,
          )
        : body;
  }
}
