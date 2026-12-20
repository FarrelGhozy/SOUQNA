import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/responsive_layout.dart';

/// Atur ulang kata sandi 2 tahap (parity `ResetPasswordPage.tsx`).
class ResetPasswordScreen extends StatefulWidget {
  final String? initialToken;
  const ResetPasswordScreen({super.key, this.initialToken});

  @override
  State<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends State<ResetPasswordScreen> {
  final _api = ApiClient.instance;
  final _email = TextEditingController();
  final _manualToken = TextEditingController();
  final _newPass = TextEditingController();
  final _confirm = TextEditingController();

  String _debugToken = '';
  bool _requestSubmitted = false;
  bool _busy = false;
  bool _success = false;
  String? _err;
  String? _info;

  @override
  void initState() {
    super.initState();
    if (widget.initialToken != null && widget.initialToken!.isNotEmpty) {
      _manualToken.text = widget.initialToken!;
    }
  }

  @override
  void dispose() {
    _email.dispose();
    _manualToken.dispose();
    _newPass.dispose();
    _confirm.dispose();
    super.dispose();
  }

  String get _effectiveToken =>
      _manualToken.text.trim().isNotEmpty ? _manualToken.text.trim() : _debugToken;

  Future<void> _requestLink() async {
    final mail = _email.text.trim();
    if (mail.isEmpty || !mail.contains('@')) {
      setState(() => _err = 'Masukkan alamat email kampus yang valid.');
      return;
    }
    setState(() {
      _busy = true;
      _err = null;
      _info = null;
    });
    try {
      final res = await _api.forgotPassword(mail);
      if (!mounted) return;
      final dbg = res['debug_token']?.toString() ?? '';
      final msg = res['message']?.toString() ?? 'Permintaan pemulihan telah diproses.';
      setState(() {
        if (dbg.isNotEmpty) {
          _debugToken = dbg;
          _info =
              'Mode Demo: Tautan pemulihan dibuat secara simulasi. Masukkan kata sandi baru Anda di bawah.';
        } else {
          _requestSubmitted = true;
          _info = msg;
        }
      });
      AppToast.success(context, msg);
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _submitReset() async {
    if (_newPass.text.length < 6) {
      setState(() => _err = 'Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (_newPass.text != _confirm.text) {
      setState(() => _err = 'Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setState(() {
      _busy = true;
      _err = null;
    });
    try {
      final res = await _api.resetPassword(_effectiveToken, _newPass.text);
      if (!mounted) return;
      setState(() => _success = true);
      AppToast.success(context, res['message']?.toString() ?? 'Kata sandi berhasil diperbarui.');
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isResetStep = _effectiveToken.isNotEmpty;

    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Atur Ulang Kata Sandi'),
      ),
      body: SingleChildScrollView(
        child: ResponsiveContent(
          maxWidth: 480,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                isResetStep
                    ? 'Buat kata sandi baru untuk akun Anda.'
                    : 'Masukkan email akun kampus Anda untuk menerima instruksi pemulihan.',
                style: const TextStyle(color: AppTheme.muted, fontSize: 13.5, height: 1.4),
              ),
              const SizedBox(height: 14),
              if (_err != null) ...[
                AppAlert.danger(_err!),
                const SizedBox(height: 12),
              ],
              if (_info != null) ...[
                AppAlert.info(_info!),
                const SizedBox(height: 12),
              ],
              if (_success)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const AppAlert.success(
                          'Kata sandi berhasil diperbarui! Silakan masuk kembali dengan kata sandi baru Anda.',
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: () => Navigator.of(context).pop(),
                          child: const Text('Kembali ke Halaman Masuk'),
                        ),
                      ],
                    ),
                  ),
                )
              else if (!isResetStep)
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
                          onSubmitted: (_) => unawaited(_requestLink()),
                          decoration: const InputDecoration(
                            hintText: 'budi@kampus.ac.id',
                            prefixIcon: Icon(Icons.alternate_email, color: AppTheme.unidaBlue),
                          ),
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: _busy ? null : _requestLink,
                          child: Text(_busy ? 'Memproses...' : 'Kirim Tautan Pemulihan'),
                        ),
                        if (_requestSubmitted) ...[
                          const SizedBox(height: 16),
                          const Divider(),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _manualToken,
                            onChanged: (_) => setState(() {}),
                            decoration: const InputDecoration(
                              labelText: 'Sudah menerima token reset?',
                              hintText: 'Tempel token pemulihan di sini',
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                )
              else
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'Kata Sandi Baru',
                          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                        ),
                        const SizedBox(height: 8),
                        TextField(
                          controller: _newPass,
                          obscureText: true,
                          textInputAction: TextInputAction.next,
                          decoration: const InputDecoration(
                            hintText: 'Minimal 6 karakter',
                            prefixIcon: Icon(Icons.lock_outline, color: AppTheme.unidaBlue),
                          ),
                        ),
                        const SizedBox(height: 14),
                        const Text(
                          'Konfirmasi Kata Sandi Baru',
                          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                        ),
                        const SizedBox(height: 8),
                        TextField(
                          controller: _confirm,
                          obscureText: true,
                          onSubmitted: (_) => unawaited(_submitReset()),
                          decoration: const InputDecoration(
                            hintText: 'Ulangi kata sandi baru',
                            prefixIcon: Icon(Icons.lock_outline, color: AppTheme.unidaBlue),
                          ),
                        ),
                        const SizedBox(height: 18),
                        ElevatedButton(
                          onPressed: _busy ? null : _submitReset,
                          child: Text(_busy ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
