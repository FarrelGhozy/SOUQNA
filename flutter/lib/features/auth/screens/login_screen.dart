import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/souqna_logo.dart';
import 'register_screen.dart';

/// Portal Masuk Civitas Kampus — Acuan Biru UNIDA Gontor.
class LoginScreen extends StatefulWidget {
  final String? notice;
  const LoginScreen({super.key, this.notice});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _api = ApiClient();
  final _auth = MockAuth.instance;
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _obscurePassword = true;
  String? err;
  bool busy = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _go(Future<void> Function() fn) async {
    setState(() {
      err = null;
      busy = true;
    });
    try {
      await fn();
    } catch (e) {
      setState(() => err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> _handleEmailLogin() async {
    final email = _email.text.trim();
    final pass = _password.text;
    if (email.isEmpty || !_auth.validEmail(email)) {
      setState(() => err = 'Masukkan alamat email kampus yang valid.');
      return;
    }
    if (pass.isEmpty) {
      setState(() => err = 'Kata sandi wajib diisi.');
      return;
    }
    await _go(() => _api.login(email, pass));
  }

  void _openRegister() {
    Navigator.of(context).push<void>(
      MaterialPageRoute<void>(
        builder: (_) => const RegisterScreen(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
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
                'Masuk ke Akun Kampus',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Gunakan akun civitas akademika UNIDA Gontor untuk belanja atau berjualan.',
                style: TextStyle(color: Colors.white.withValues(alpha: 0.85), fontSize: 12),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // Notice Pengalihan Guard
        if (widget.notice != null)
          Container(
            margin: const EdgeInsets.only(bottom: 14),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AppTheme.warningSoft,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppTheme.warning.withValues(alpha: 0.3)),
            ),
            child: Row(
              children: [
                const Icon(Icons.info_outline, color: AppTheme.warning, size: 20),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    widget.notice!,
                    style: const TextStyle(color: AppTheme.warning, fontSize: 13, fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ),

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

        // Input Form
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
                    hintText: 'Masukkan kata sandi akun',
                    helperText: 'Kata sandi akun demo: password123',
                    prefixIcon: const Icon(Icons.lock_outline, size: 20, color: AppTheme.unidaBlue),
                    suffixIcon: IconButton(
                      icon: Icon(_obscurePassword ? Icons.visibility_off : Icons.visibility, size: 20),
                      onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                    ),
                  ),
                ),
                const SizedBox(height: 16),

                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: busy ? null : _handleEmailLogin,
                    child: Text(busy ? 'Memproses...' : 'Masuk Sekarang'),
                  ),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    const Expanded(child: Divider(color: AppTheme.border)),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      child: Text(
                        'atau',
                        style: TextStyle(
                          fontSize: 12,
                          color: AppTheme.muted,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                    const Expanded(child: Divider(color: AppTheme.border)),
                  ],
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: null,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppTheme.muted,
                      backgroundColor: Colors.white,
                      side: const BorderSide(color: AppTheme.border),
                      minimumSize: const Size(double.infinity, 46),
                    ),
                    icon: Image.asset(
                      'assets/images/google-logo.png',
                      width: 20,
                      height: 20,
                      errorBuilder: (_, __, ___) => const Icon(
                        Icons.g_mobiledata,
                        size: 24,
                        color: AppTheme.muted,
                      ),
                    ),
                    label: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Text('Masuk dengan Google'),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                          decoration: BoxDecoration(
                            color: AppTheme.border,
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: const Text(
                            'Segera',
                            style: TextStyle(fontSize: 10, color: AppTheme.muted, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 6),
                const Center(
                  child: Text(
                    'Integrasi Single Sign-On (SSO) Google UNIDA sedang disiapkan.',
                    style: TextStyle(fontSize: 11, color: AppTheme.muted),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),

        // Tautan Daftar Baru
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Text('Belum memiliki akun civitas?', style: TextStyle(color: AppTheme.muted, fontSize: 13)),
            TextButton(
              onPressed: _openRegister,
              child: const Text('Daftar di sini', style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.unidaBlue)),
            ),
          ],
        ),
        const SizedBox(height: 14),

        // Pilihan Akun Cepat (Preset Demo)
        const Text(
          'Masuk Cepat Akun Demo',
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: AppTheme.unidaNavy),
        ),
        const SizedBox(height: 10),
        _buildRolePresetCard(
          role: 'buyer',
          name: 'Budi Pembeli',
          email: 'budi@kampus.ac.id',
          roleLabel: 'Pembeli (Mahasiswa)',
          icon: Icons.school_outlined,
          color: AppTheme.unidaBlue,
        ),
        const SizedBox(height: 8),
        _buildRolePresetCard(
          role: 'merchant',
          name: 'Siti Kantin',
          email: 'siti@kantin.id',
          roleLabel: 'Kantin Sehat & Halal UNIDA (Merchant)',
          icon: Icons.storefront,
          color: AppTheme.unidaNavy,
        ),
        const SizedBox(height: 8),
        _buildRolePresetCard(
          role: 'admin',
          name: 'Admin Souqna',
          email: 'admin@souqna.id',
          roleLabel: 'Pengelola Sistem (Admin)',
          icon: Icons.admin_panel_settings_outlined,
          color: AppTheme.warning,
        ),
        const SizedBox(height: 24),
      ],
    );
  }

  Widget _buildRolePresetCard({
    required String role,
    required String name,
    required String email,
    required String roleLabel,
    required IconData icon,
    required Color color,
  }) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppTheme.border),
      ),
      child: ListTile(
        onTap: busy ? null : () => _go(() => _api.loginAs(role)),
        leading: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Icon(icon, color: color, size: 22),
        ),
        title: Text(name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
        subtitle: Text('$roleLabel\n$email', style: const TextStyle(fontSize: 12, color: AppTheme.muted)),
        isThreeLine: true,
        trailing: const Icon(Icons.arrow_forward_ios, size: 14, color: AppTheme.muted),
      ),
    );
  }
}
