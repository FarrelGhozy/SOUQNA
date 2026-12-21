import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/services/upload_service.dart';
import '../../../core/utils/image_compressor.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/image_upload_field.dart';
import '../../../shared/widgets/responsive_layout.dart';

/// Form Jadi Merchant (1 akun 1 toko, validasi biaya antar mentah, & layout responsif).
class BecomeMerchantScreen extends StatefulWidget {
  const BecomeMerchantScreen({super.key});

  @override
  State<BecomeMerchantScreen> createState() => _BecomeMerchantScreenState();
}

class _BecomeMerchantScreenState extends State<BecomeMerchantScreen> {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  final _name = TextEditingController();
  final _desc = TextEditingController();
  final _pickup = TextEditingController();
  final _fee = TextEditingController(text: '5000');

  String _logoUrl = '';
  bool _uploadingLogo = false;
  bool _loading = true;
  bool _busy = false;
  bool _deliv = true;
  String? _err;
  StoreMock? _existing;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _name.dispose();
    _desc.dispose();
    _pickup.dispose();
    _fee.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final s = _auth.session.value;
    if (s == null) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    try {
      final ex = await _api.getMyStore(s.id);
      if (mounted) setState(() => _existing = ex);
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submit() async {
    final s = _auth.session.value;
    if (s == null) return;
    final rawFee = _fee.text.trim();
    var parsedFee = 0;
    if (_deliv) {
      if (rawFee.isEmpty || !RegExp(r'^\d+$').hasMatch(rawFee)) {
        setState(() => _err = 'Biaya antar harus berupa angka non-negatif.');
        return;
      }
      parsedFee = int.parse(rawFee);
    }

    setState(() {
      _busy = true;
      _err = null;
    });
    try {
      final st = await _api.createMyStore(
        ownerId: s.id,
        name: _name.text,
        description: _desc.text,
        logoUrl: _logoUrl,
        pickupLocation: _pickup.text,
        deliveryAvailable: _deliv,
        deliveryFee: parsedFee,
      );
      await _auth.attachStore(st.id);
      await _api.getMe().catchError((_) => null);
      await _auth.setSellerMode(true);
      if (!mounted) return;
      AppToast.success(context, 'Toko "${st.name}" berhasil dibuat!');
      Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Buka Toko Merchant'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _existing != null
              ? EmptyState(
                  icon: Icons.storefront,
                  title: 'Sudah Memiliki Toko',
                  description:
                      'Akun ini sudah terdaftar sebagai pemilik toko "${_existing!.name}". Satu akun hanya dapat memiliki satu toko.',
                )
              : SingleChildScrollView(
                  child: ResponsiveContent(
                    maxWidth: 720,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (_err != null) ...[
                          AppAlert.danger(_err!),
                          const SizedBox(height: 12),
                        ],
                        Card(
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                const Text(
                                  'Formulir Pendaftaran Toko',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                    color: AppTheme.unidaNavy,
                                  ),
                                ),
                                const Divider(height: 20),
                                TextField(
                                  controller: _name,
                                  decoration: const InputDecoration(
                                    labelText: 'Nama Toko* (min. 3 karakter)',
                                    prefixIcon: Icon(Icons.storefront, color: AppTheme.unidaBlue),
                                  ),
                                ),
                                const SizedBox(height: 12),
                                TextField(
                                  controller: _desc,
                                  maxLines: 3,
                                  decoration: const InputDecoration(
                                    labelText: 'Deskripsi Toko',
                                    alignLabelWithHint: true,
                                  ),
                                ),
                                const SizedBox(height: 12),
                                ImageUploadField(
                                  label: 'Logo Toko (Opsional)',
                                  value: _logoUrl,
                                  preset: ImagePreset.storeLogo,
                                  folder: UploadFolder.stores,
                                  previewShape: ImagePreviewShape.circle,
                                  previewSize: 64,
                                  disabled: _busy,
                                  onChanged: (v) => setState(() => _logoUrl = v),
                                  onBusyChanged: (b) => setState(() => _uploadingLogo = b),
                                  helperText:
                                      'Ditampilkan di halaman toko, kartu penjual di detail produk, dan panel admin.',
                                ),
                                const SizedBox(height: 12),
                                TextField(
                                  controller: _pickup,
                                  decoration: const InputDecoration(
                                    labelText: 'Lokasi Pengambilan (Pickup)*',
                                    prefixIcon:
                                        Icon(Icons.location_on_outlined, color: AppTheme.unidaBlue),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                SwitchListTile(
                                  contentPadding: EdgeInsets.zero,
                                  title: const Text('Melayani Pengantaran Langsung'),
                                  value: _deliv,
                                  activeThumbColor: AppTheme.unidaGold,
                                  onChanged: (v) => setState(() => _deliv = v),
                                ),
                                if (_deliv) ...[
                                  const SizedBox(height: 8),
                                  TextField(
                                    controller: _fee,
                                    keyboardType: TextInputType.number,
                                    decoration: const InputDecoration(
                                      labelText: 'Biaya Antar (Rp)',
                                      prefixText: 'Rp ',
                                    ),
                                  ),
                                ],
                                const SizedBox(height: 18),
                                ElevatedButton(
                                  onPressed: (_busy || _uploadingLogo) ? null : _submit,
                                  child: Text(_busy ? 'Membuat Toko...' : 'Buat Toko Sekarang'),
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
