import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/services/upload_service.dart';
import '../../../core/utils/image_compressor.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/image_upload_field.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/status_badge.dart';

/// Pengaturan & profil toko merchant (validasi fee mentah, status badge, & dispose()).
class StoreProfileScreen extends StatefulWidget {
  final String ownerId;
  final bool isEmbedded;

  const StoreProfileScreen({
    super.key,
    required this.ownerId,
    this.isEmbedded = false,
  });

  @override
  State<StoreProfileScreen> createState() => _StoreProfileScreenState();
}

class _StoreProfileScreenState extends State<StoreProfileScreen> {
  final _api = ApiClient.instance;
  final _name = TextEditingController();
  final _desc = TextEditingController();
  final _pickup = TextEditingController();
  final _fee = TextEditingController();

  String _logoUrl = '';
  bool _uploadingLogo = false;
  bool _loading = true;
  bool _busy = false;
  bool _deliv = false;
  String _storeStatus = 'active';
  String? _err;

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
    try {
      final s = await _api.getMyStore(widget.ownerId);
      if (s != null) {
        _name.text = s.name;
        _desc.text = s.description;
        _pickup.text = s.pickupLocation;
        _fee.text = s.deliveryFee.toString();
        _deliv = s.deliveryAvailable;
        _storeStatus = s.status;
        _logoUrl = s.logoUrl ?? '';
      }
    } catch (e) {
      _err = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    final rawFee = _fee.text.trim();
    var parsedFee = 0;
    if (_deliv) {
      if (rawFee.isEmpty || !RegExp(r'^\d+$').hasMatch(rawFee)) {
        setState(() => _err = 'Biaya ongkos kirim harus berupa angka non-negatif.');
        return;
      }
      parsedFee = int.parse(rawFee);
    }

    setState(() {
      _busy = true;
      _err = null;
    });
    try {
      await _api.updateMyStore(
        ownerId: widget.ownerId,
        name: _name.text,
        description: _desc.text,
        logoUrl: _logoUrl,
        pickupLocation: _pickup.text,
        deliveryAvailable: _deliv,
        deliveryFee: parsedFee,
      );
      if (mounted) AppToast.success(context, 'Profil toko berhasil diperbarui.');
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _buildBody(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());

    return SingleChildScrollView(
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
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Identitas Toko',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: AppTheme.unidaNavy,
                          ),
                        ),
                        StatusBadge.storeStatus(_storeStatus),
                      ],
                    ),
                    const Divider(height: 20),
                    TextField(
                      controller: _name,
                      decoration: const InputDecoration(
                        labelText: 'Nama Toko*',
                        prefixIcon: Icon(Icons.storefront, color: AppTheme.unidaBlue, size: 20),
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
                        hintText: 'Cth: Gedung Terpadu Lt. 1 / Asrama Ibnu Rusyd',
                        prefixIcon:
                            Icon(Icons.location_on_outlined, color: AppTheme.unidaBlue, size: 20),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 14),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'Metode Penyerahan Barang',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: AppTheme.unidaNavy,
                      ),
                    ),
                    const Divider(height: 20),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text(
                        'Melayani Pengantaran Langsung',
                        style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                      ),
                      subtitle: const Text(
                        'Antar pesanan ke lokasi pembeli di area kampus',
                        style: TextStyle(fontSize: 12, color: AppTheme.muted),
                      ),
                      value: _deliv,
                      activeThumbColor: AppTheme.unidaGold,
                      onChanged: (v) => setState(() => _deliv = v),
                    ),
                    if (_deliv) ...[
                      const SizedBox(height: 10),
                      TextField(
                        controller: _fee,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Biaya Ongkos Kirim (Rp)',
                          prefixText: 'Rp ',
                          hintText: '0 (Gratis Ongkir)',
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            const SizedBox(height: 18),
            ElevatedButton(
              onPressed: (_busy || _uploadingLogo) ? null : _save,
              child: Text(_busy ? 'Menyimpan...' : 'Simpan Perubahan Toko'),
            ),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final body = _buildBody(context);
    if (widget.isEmbedded) return body;

    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Profil Toko'),
      ),
      body: body,
    );
  }
}
