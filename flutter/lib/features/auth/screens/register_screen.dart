import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/souqna_logo.dart';
import 'login_screen.dart';

/// Form Pendaftaran Civitas Akademika UNIDA Gontor.
class RegisterScreen extends StatefulWidget {
  final VoidCallback? onSwitchToLogin;

  const RegisterScreen({super.key, this.onSwitchToLogin});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _api = ApiClient();
  final _auth = MockAuth.instance;
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirmPassword = TextEditingController();

  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  String? err;
  bool busy = false;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    _confirmPassword.dispose();
    super.dispose();
  }

  Future<void> _handleRegister() async {
    final name = _name.text.trim();
    final email = _email.text.trim();
    final pass = _password.text;
    final confirm = _confirmPassword.text;

    if (name.isEmpty) {
      setState(() => err = 'Nama lengkap wajib diisi.');
      return;
    }
    if (email.isEmpty || !_auth.validEmail(email)) {
      setState(() => err = 'Format email tidak valid.');
      return;
    }
    if (pass.length < 6) {
      setState(() => err = 'Kata sandi minimal 6 karakter.');
      return;
    }
    if (pass != confirm) {
      setState(() => err = 'Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setState(() {
      err = null;
      busy = true;
    });

    try {
      await _api.register(name, email, pass);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Pendaftaran akun civitas berhasil.'),
            backgroundColor: AppTheme.success,
          ),
        );
        if (Navigator.of(context).canPop()) {
          Navigator.of(context).pop();
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() => err = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  void _navigateToLogin() {
    if (widget.onSwitchToLogin != null) {
      widget.onSwitchToLogin!();
    } else if (Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
    } else {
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
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final body = ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Brand Header Kampus
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [AppTheme.unidaNavy, AppTheme.unidaBlue],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(16),
            boxShadow: [
              BoxShadow(
                color: AppTheme.unidaNavy.withValues(alpha: 0.15),
                blurRadius: 12,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SouqnaLogo(
                size: SouqnaLogoSize.md,
                isDark: true,
                subtext: 'UNIDA Gontor',
              ),
              const SizedBox(height: 14),
              const Text(
                'Daftar Akun Baru',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Daftarkan identitas civitas akademika UNIDA Gontor untuk belanja atau berjualan di SOUQNA.',
                style: TextStyle(color: Colors.white.withValues(alpha: 0.85), fontSize: 12),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // Error Banner
        if (err != null)
          Container(
            margin: const EdgeInsets.only(bottom: 14),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AppTheme.dangerSoft,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppTheme.danger.withValues(alpha: 0.3)),
            ),
            child: Row(
              children: [
                const Icon(Icons.error_outline, color: AppTheme.danger, size: 20),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    err!,
                    style: const TextStyle(color: AppTheme.danger, fontSize: 13, fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ),

        // Form Card
        Card(
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: const BorderSide(color: AppTheme.border),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Nama Lengkap', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                const SizedBox(height: 8),
                TextField(
                  controller: _name,
                  decoration: const InputDecoration(
                    hintText: 'Contoh: Ahmad Fauzan',
                    prefixIcon: Icon(Icons.person_outline, size: 20, color: AppTheme.unidaBlue),
                  ),
                ),
                const SizedBox(height: 14),

                const Text('Alamat Email Kampus', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                const SizedBox(height: 8),
                TextField(
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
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
                  decoration: InputDecoration(
                    hintText: 'Minimal 6 karakter',
                    prefixIcon: const Icon(Icons.lock_outline, size: 20, color: AppTheme.unidaBlue),
                    suffixIcon: IconButton(
                      icon: Icon(_obscurePassword ? Icons.visibility_off : Icons.visibility, size: 20),
                      onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                    ),
                  ),
                ),
                const SizedBox(height: 14),

                const Text('Konfirmasi Kata Sandi', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                const SizedBox(height: 8),
                TextField(
                  controller: _confirmPassword,
                  obscureText: _obscureConfirm,
                  decoration: InputDecoration(
                    hintText: 'Ulangi kata sandi di atas',
                    prefixIcon: const Icon(Icons.lock_outline, size: 20, color: AppTheme.unidaBlue),
                    suffixIcon: IconButton(
                      icon: Icon(_obscureConfirm ? Icons.visibility_off : Icons.visibility, size: 20),
                      onPressed: () => setState(() => _obscureConfirm = !_obscureConfirm),
                    ),
                  ),
                ),
                const SizedBox(height: 20),

                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: busy ? null : _handleRegister,
                    child: Text(busy ? 'Memproses Pendaftaran...' : 'Daftar Akun Baru'),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // Tautan Masuk
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Text('Sudah memiliki akun civitas?', style: TextStyle(color: AppTheme.muted, fontSize: 13)),
            TextButton(
              onPressed: _navigateToLogin,
              child: const Text('Masuk di sini', style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.unidaBlue)),
            ),
          ],
        ),
      ],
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
