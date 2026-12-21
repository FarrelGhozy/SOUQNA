import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import '../../core/config/app_config.dart';
import '../theme/app_theme.dart';

/// Pilihan avatar civitas UNIDA Gontor (parity `AvatarPickerModal.tsx`).
/// Nilai `url` memakai `.svg` agar sama persis dengan web/DB, sementara asset Flutter
/// otomatis diarahkan ke versi `.png` 256×256 di `assets/images/avatars/`.
const List<({String id, String label, String url})> civitasAvatars = [
  (
    id: 'student-m1',
    label: 'Mahasiswa Jas Navy',
    url: '/images/avatars/avatar-student-m1.svg',
  ),
  (
    id: 'student-f1',
    label: 'Mahasiswi Hijab Navy',
    url: '/images/avatars/avatar-student-f1.svg',
  ),
  (
    id: 'student-m2',
    label: 'Mahasiswa Kemeja Biru',
    url: '/images/avatars/avatar-student-m2.svg',
  ),
  (
    id: 'student-f2',
    label: 'Mahasiswi Hijab Gold',
    url: '/images/avatars/avatar-student-f2.svg',
  ),
  (
    id: 'lecturer-m',
    label: 'Dosen / Ustadz',
    url: '/images/avatars/avatar-lecturer-m.svg',
  ),
  (
    id: 'staff-f',
    label: 'Staf Administrasi',
    url: '/images/avatars/avatar-staff-f.svg',
  ),
];

/// Avatar pengguna dengan dukungan asset lokal PNG, URL network, dan fallback inisial.
class AppAvatar extends StatelessWidget {
  final String? avatarUrl;
  final String name;
  final double size;
  final bool showGoldRing;

  const AppAvatar({
    super.key,
    required this.name,
    this.avatarUrl,
    this.size = 48,
    this.showGoldRing = false,
  });

  static String? resolveLocalAsset(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final src = raw.trim();
    if (src.startsWith('/images/')) {
      if (src.startsWith('/images/avatars/') && src.endsWith('.svg')) {
        return 'assets${src.substring(0, src.length - 4)}.png';
      }
      return 'assets$src';
    }
    // Dukung URL S3 penuh yang menyimpan basename avatar civitas `.svg`
    final uri = Uri.tryParse(src);
    if (uri != null && uri.pathSegments.isNotEmpty) {
      final last = uri.pathSegments.last;
      if (last.startsWith('avatar-') && last.endsWith('.svg')) {
        final match = civitasAvatars.any((a) => a.url.endsWith('/$last'));
        if (match) {
          return 'assets/images/avatars/${last.substring(0, last.length - 4)}.png';
        }
      }
    }
    return null;
  }

  static String? resolveNetworkUrl(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final src = raw.trim();
    if (src.startsWith('http://') || src.startsWith('https://')) return src;
    if (src.startsWith('/uploads/')) return '${AppConfig.apiOrigin}$src';
    return null;
  }

  Widget _initial() {
    final trimmed = name.trim();
    final letter = trimmed.isNotEmpty ? trimmed.substring(0, 1).toUpperCase() : 'U';
    return Container(
      width: size,
      height: size,
      color: AppTheme.unidaNavy,
      alignment: Alignment.center,
      child: Text(
        letter,
        style: TextStyle(
          color: AppTheme.unidaGold,
          fontSize: size * 0.4,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }

  static Uint8List? decodeDataImage(String? raw) {
    if (raw == null || !raw.startsWith('data:image/')) return null;
    final idx = raw.indexOf(',');
    if (idx < 0 || idx >= raw.length - 1) return null;
    try {
      return base64Decode(raw.substring(idx + 1));
    } catch (_) {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final memoryBytes = decodeDataImage(avatarUrl);
    final asset = resolveLocalAsset(avatarUrl);
    final net = resolveNetworkUrl(avatarUrl);

    Widget content;
    if (memoryBytes != null) {
      content = Image.memory(
        memoryBytes,
        width: size,
        height: size,
        fit: BoxFit.cover,
        errorBuilder: (_, _, _) => _initial(),
      );
    } else if (asset != null) {
      content = Image.asset(
        asset,
        width: size,
        height: size,
        fit: BoxFit.cover,
        errorBuilder: (_, _, _) => _initial(),
      );
    } else if (net != null) {
      content = Image.network(
        net,
        width: size,
        height: size,
        fit: BoxFit.cover,
        errorBuilder: (_, _, _) => _initial(),
      );
    } else {
      content = _initial();
    }

    return Container(
      width: size + (showGoldRing ? 6 : 0),
      height: size + (showGoldRing ? 6 : 0),
      padding: showGoldRing ? const EdgeInsets.all(2) : EdgeInsets.zero,
      decoration: showGoldRing
          ? BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(color: AppTheme.unidaGold, width: 2),
            )
          : null,
      child: ClipOval(child: content),
    );
  }
}
