import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/app_avatar.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../chat/screens/chat_list_screen.dart';
import '../../merchant/screens/become_merchant_screen.dart';
import '../../wishlist/screens/wishlist_screen.dart';

/// Profil Pengguna, Pemilih 6 Avatar Civitas, Transisi Mode Penjual, & Ubah Kata Sandi.
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _loc = TextEditingController();
  final _curPass = TextEditingController();
  final _newPass = TextEditingController();

  bool _init = false;
  bool _saving = false;
  bool _savingAvatar = false;
  bool _changingPass = false;
  String? _err;

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _loc.dispose();
    _curPass.dispose();
    _newPass.dispose();
    super.dispose();
  }

  String _roleLabel(String role) => switch (role) {
        'admin' => 'Administrator',
        'merchant' => 'Penjual (Merchant)',
        _ => 'Pembeli Civitas',
      };

  Future<void> _openAvatarPicker(UserMock user) async {
    var selected = user.avatarUrl ?? civitasAvatars.first.url;
    final screenWidth = MediaQuery.sizeOf(context).width;

    Widget picker(StateSetter setModalState) => Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Pilih Avatar Civitas UNIDA',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: AppTheme.unidaNavy,
                ),
              ),
              const SizedBox(height: 14),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: civitasAvatars.length,
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 3,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  mainAxisExtent: 112,
                ),
                itemBuilder: (_, idx) {
                  final av = civitasAvatars[idx];
                  final active = selected == av.url;
                  return InkWell(
                    borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                    onTap: () => setModalState(() => selected = av.url),
                    child: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: active ? AppTheme.unidaGoldSoft : AppTheme.surfaceMuted,
                        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                        border: Border.all(
                          color: active ? AppTheme.unidaGold : AppTheme.border,
                          width: active ? 2 : 1,
                        ),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          AppAvatar(avatarUrl: av.url, name: user.fullName, size: 54),
                          const SizedBox(height: 6),
                          Text(
                            av.label,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                              color: AppTheme.unidaNavy,
                              height: 1.15,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.of(context).pop(),
                      child: const Text('Batal'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () => Navigator.of(context).pop(selected),
                      child: const Text('Terapkan'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        );

    final chosen = screenWidth >= 640
        ? await showDialog<String>(
            context: context,
            builder: (_) => Dialog(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 440),
                child: StatefulBuilder(builder: (_, s) => picker(s)),
              ),
            ),
          )
        : await showModalBottomSheet<String>(
            context: context,
            isScrollControlled: true,
            builder: (_) => StatefulBuilder(builder: (_, s) => SingleChildScrollView(child: picker(s))),
          );

    if (chosen == null) return;
    setState(() => _savingAvatar = true);
    try {
      await _api.updateMe(avatarUrl: chosen);
      if (mounted) AppToast.success(context, 'Foto profil berhasil diperbarui.');
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _savingAvatar = false);
    }
  }

  Future<void> _removeAvatar() async {
    setState(() => _savingAvatar = true);
    try {
      await _api.updateMe(avatarUrl: '');
      if (mounted) AppToast.info(context, 'Foto profil dihapus (kembali ke inisial).');
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _savingAvatar = false);
    }
  }

  Future<void> _saveProfile() async {
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await _api.updateMe(
        fullName: _name.text,
        phone: _phone.text,
        defaultLocation: _loc.text,
      );
      if (mounted) AppToast.success(context, 'Profil berhasil diperbarui.');
    } catch (e) {
      final msg = e.toString().replaceFirst('Exception: ', '');
      if (mounted) {
        setState(() => _err = msg);
        AppToast.error(context, msg);
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _handleChangePassword() async {
    if (_curPass.text.isEmpty) {
      AppToast.error(context, 'Masukkan kata sandi saat ini.');
      return;
    }
    if (_newPass.text.length < 6) {
      AppToast.error(context, 'Kata sandi baru minimal 6 karakter.');
      return;
    }
    setState(() => _changingPass = true);
    try {
      await _api.changePassword(_curPass.text, _newPass.text);
      _curPass.clear();
      _newPass.clear();
      if (mounted) AppToast.success(context, 'Kata sandi berhasil diperbarui.');
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _changingPass = false);
    }
  }

  Future<void> _confirmLogout() async {
    final ok = await showConfirmDialog(
      context,
      title: 'Keluar dari Akun',
      message: 'Apakah Anda yakin ingin keluar dari sesi SOUQNA di perangkat ini?',
      confirmLabel: 'Ya, Keluar',
      isDanger: true,
    );
    if (ok) await _api.logout();
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<UserMock?>(
      valueListenable: _auth.session,
      builder: (_, s, _) {
        if (s == null) {
          return const Center(child: Text('Sesi berakhir. Silakan masuk kembali.'));
        }
        if (!_init) {
          _name.text = s.fullName;
          _phone.text = s.phone ?? '';
          _loc.text = s.defaultLocation ?? '';
          _init = true;
        }

        return SingleChildScrollView(
          child: ResponsiveContent(
            maxWidth: 760,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Hero Profil
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: LayoutBuilder(
                      builder: (_, constraints) {
                        final stacked = constraints.maxWidth < 400;
                        final avatar = AppAvatar(
                          avatarUrl: s.avatarUrl,
                          name: s.fullName,
                          size: 72,
                          showGoldRing: true,
                        );
                        final info = Column(
                          crossAxisAlignment:
                              stacked ? CrossAxisAlignment.center : CrossAxisAlignment.start,
                          children: [
                            Text(
                              s.fullName,
                              textAlign: stacked ? TextAlign.center : TextAlign.start,
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w800,
                                color: AppTheme.unidaNavy,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              s.email,
                              style: const TextStyle(fontSize: 12.5, color: AppTheme.muted),
                            ),
                            const SizedBox(height: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                              decoration: BoxDecoration(
                                color: AppTheme.unidaGoldSoft,
                                borderRadius: BorderRadius.circular(AppTheme.radiusFull),
                                border: Border.all(
                                  color: AppTheme.unidaGold.withValues(alpha: 0.6),
                                ),
                              ),
                              child: Text(
                                _roleLabel(s.role),
                                style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w800,
                                  color: AppTheme.unidaNavy,
                                ),
                              ),
                            ),
                            const SizedBox(height: 12),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              alignment: stacked ? WrapAlignment.center : WrapAlignment.start,
                              children: [
                                OutlinedButton(
                                  style: OutlinedButton.styleFrom(
                                    minimumSize: const Size(0, 36),
                                    padding: const EdgeInsets.symmetric(horizontal: 12),
                                  ),
                                  onPressed: _savingAvatar ? null : () => _openAvatarPicker(s),
                                  child: Text(
                                    _savingAvatar ? 'Menyimpan...' : 'Ganti Foto',
                                    style: const TextStyle(fontSize: 12),
                                  ),
                                ),
                                if (s.avatarUrl != null && s.avatarUrl!.isNotEmpty)
                                  TextButton(
                                    style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
                                    onPressed: _savingAvatar ? null : _removeAvatar,
                                    child: const Text('Hapus Foto', style: TextStyle(fontSize: 12)),
                                  ),
                              ],
                            ),
                          ],
                        );
                        return stacked
                            ? Column(children: [avatar, const SizedBox(height: 12), info])
                            : Row(
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [avatar, const SizedBox(width: 16), Expanded(child: info)],
                              );
                      },
                    ),
                  ),
                ),
                const SizedBox(height: 16),

                // Transisi Mode Toko
                if (s.hasStore)
                  Card(
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                      side: const BorderSide(color: AppTheme.unidaGold, width: 1.5),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(8),
                                decoration: BoxDecoration(
                                  color: AppTheme.unidaGoldSoft,
                                  borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                                ),
                                child: const Icon(Icons.storefront, color: AppTheme.unidaNavy, size: 22),
                              ),
                              const SizedBox(width: 12),
                              const Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Panel Penjual (Seller Centre)',
                                      style: TextStyle(
                                        fontWeight: FontWeight.w800,
                                        fontSize: 14.5,
                                        color: AppTheme.unidaNavy,
                                      ),
                                    ),
                                    Text(
                                      'Gerai toko aktif — kelola katalog & pesanan COD',
                                      style: TextStyle(fontSize: 12, color: AppTheme.muted),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          ValueListenableBuilder<bool>(
                            valueListenable: _auth.sellerMode,
                            builder: (_, seller, _) => seller
                                ? OutlinedButton.icon(
                                    onPressed: () => unawaited(_auth.setSellerMode(false)),
                                    icon: const Icon(Icons.shopping_bag_outlined, size: 18),
                                    label: const Text('Beralih ke Mode Pembeli'),
                                  )
                                : ElevatedButton.icon(
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor: AppTheme.unidaNavy,
                                      foregroundColor: AppTheme.unidaGold,
                                    ),
                                    onPressed: () => unawaited(_auth.setSellerMode(true)),
                                    icon: const Icon(Icons.dashboard_customize_outlined, size: 18),
                                    label: const Text('Buka Mode Toko'),
                                  ),
                          ),
                        ],
                      ),
                    ),
                  )
                else if (s.storeId != null && s.storeId!.isNotEmpty)
                  Card(
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                      side: const BorderSide(color: AppTheme.warning, width: 1.2),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: AppTheme.warningSoft,
                              borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                            ),
                            child: const Icon(Icons.store_mall_directory_outlined,
                                color: AppTheme.warning, size: 22),
                          ),
                          const SizedBox(width: 12),
                          const Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Toko Sedang Nonaktif',
                                  style: TextStyle(
                                    fontWeight: FontWeight.w800,
                                    fontSize: 14.5,
                                    color: AppTheme.unidaNavy,
                                  ),
                                ),
                                Text(
                                  'Toko Anda saat ini dinonaktifkan atau ditangguhkan. Hubungi admin kampus untuk mengaktifkan kembali.',
                                  style: TextStyle(fontSize: 12, color: AppTheme.muted),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  )
                else
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(8),
                                decoration: BoxDecoration(
                                  color: AppTheme.infoSoft,
                                  borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                                ),
                                child: const Icon(Icons.store, color: AppTheme.unidaBlue, size: 22),
                              ),
                              const SizedBox(width: 12),
                              const Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Buka Toko di SOUQNA',
                                      style: TextStyle(
                                        fontWeight: FontWeight.w800,
                                        fontSize: 14.5,
                                        color: AppTheme.unidaNavy,
                                      ),
                                    ),
                                    Text(
                                      'Jual makanan, buku, atau jasa ke civitas kampus.',
                                      style: TextStyle(fontSize: 12, color: AppTheme.muted),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          ElevatedButton(
                            onPressed: () => unawaited(
                              Navigator.of(context)
                                  .push<bool>(
                                    MaterialPageRoute<bool>(
                                      builder: (_) => const BecomeMerchantScreen(),
                                    ),
                                  )
                                  .then((ok) {
                                if (ok == true && mounted) setState(() => _init = false);
                              }),
                            ),
                            child: const Text('Daftar Menjadi Merchant'),
                          ),
                        ],
                      ),
                    ),
                  ),
                const SizedBox(height: 16),

                // Form Informasi Pribadi
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'Informasi Pribadi & Pengiriman',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                            color: AppTheme.unidaNavy,
                          ),
                        ),
                        const Divider(height: 20),
                        if (_err != null) ...[
                          AppAlert.danger(_err!),
                          const SizedBox(height: 12),
                        ],
                        TextField(
                          controller: _name,
                          decoration: const InputDecoration(
                            labelText: 'Nama Lengkap',
                            prefixIcon: Icon(Icons.person_outline, size: 20),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _phone,
                          keyboardType: TextInputType.phone,
                          decoration: const InputDecoration(
                            labelText: 'Nomor WhatsApp / HP',
                            helperText: 'Dipakai merchant untuk koordinasi serah terima COD',
                            prefixIcon: Icon(Icons.phone_outlined, size: 20),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _loc,
                          decoration: const InputDecoration(
                            labelText: 'Lokasi Pengiriman Default',
                            helperText: 'Otomatis terisi saat checkout pengantaran',
                            prefixIcon: Icon(Icons.place_outlined, size: 20),
                          ),
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: _saving ? null : _saveProfile,
                          child: Text(_saving ? 'Menyimpan...' : 'Simpan Profil'),
                        ),
                      ],
                    ),
                  ),
                ),

                if (!AppConfig.useMock) ...[
                  const SizedBox(height: 16),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Text(
                            'Keamanan & Kata Sandi',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                              color: AppTheme.unidaNavy,
                            ),
                          ),
                          const Divider(height: 20),
                          TextField(
                            controller: _curPass,
                            obscureText: true,
                            decoration: const InputDecoration(
                              labelText: 'Kata Sandi Saat Ini',
                              prefixIcon: Icon(Icons.lock_outline, size: 20),
                            ),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _newPass,
                            obscureText: true,
                            decoration: const InputDecoration(
                              labelText: 'Kata Sandi Baru (min. 6 karakter)',
                              prefixIcon: Icon(Icons.lock_reset, size: 20),
                            ),
                          ),
                          const SizedBox(height: 14),
                          OutlinedButton(
                            onPressed: _changingPass ? null : _handleChangePassword,
                            child: Text(_changingPass ? 'Memperbarui...' : 'Ubah Kata Sandi'),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],

                const SizedBox(height: 16),
                Card(
                  child: Column(
                    children: [
                      ListTile(
                        leading: const Icon(Icons.favorite_outline, color: AppTheme.unidaBlue),
                        title: const Text(
                          'Wishlist Saya',
                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                        ),
                        trailing: const Icon(Icons.chevron_right, color: AppTheme.muted),
                        onTap: () => unawaited(
                          Navigator.of(context).push<void>(
                            MaterialPageRoute<void>(builder: (_) => const WishlistScreen()),
                          ),
                        ),
                      ),
                      const Divider(height: 1, indent: 56),
                      ListTile(
                        leading: const Icon(Icons.chat_bubble_outline, color: AppTheme.unidaBlue),
                        title: const Text(
                          'Pesan & Chat Toko',
                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                        ),
                        trailing: const Icon(Icons.chevron_right, color: AppTheme.muted),
                        onTap: () => unawaited(
                          Navigator.of(context).push<void>(
                            MaterialPageRoute<void>(builder: (_) => const ChatListScreen()),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppTheme.danger,
                    side: const BorderSide(color: AppTheme.danger),
                  ),
                  onPressed: _confirmLogout,
                  icon: const Icon(Icons.logout, size: 18),
                  label: const Text('Keluar dari Akun'),
                ),
                const SizedBox(height: 20),
              ],
            ),
          ),
        );
      },
    );
  }
}
