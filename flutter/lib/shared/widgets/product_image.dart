import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import '../../core/config/app_config.dart';
import '../theme/app_theme.dart';

/// Gambar produk: `/images/...` dipetakan ke asset lokal, `/uploads/...` ke origin API,
/// URL http(s) lewat network. Selalu dilengkapi fallback aman.
class ProductImage extends StatelessWidget {
  final String source;
  final BoxFit fit;
  final double? width;
  final double? height;
  final double errorIconSize;
  final bool showLoading;

  const ProductImage(
    this.source, {
    super.key,
    this.fit = BoxFit.cover,
    this.width,
    this.height,
    this.errorIconSize = 28,
    this.showLoading = false,
  });

  static String? assetFor(String source) {
    if (source.startsWith('/images/')) return 'assets$source';
    return null;
  }

  static String? networkUrlFor(String source) {
    if (source.startsWith('http://') || source.startsWith('https://')) return source;
    if (source.startsWith('/uploads/')) return '${AppConfig.apiOrigin}$source';
    return null;
  }

  Widget _fallback() => Container(
        width: width,
        height: height,
        color: AppTheme.surfaceMuted,
        child: Center(
          child: Icon(
            Icons.image_not_supported_outlined,
            color: AppTheme.muted,
            size: errorIconSize,
          ),
        ),
      );

  static Uint8List? decodeDataImage(String source) {
    if (!source.startsWith('data:image/')) return null;
    final idx = source.indexOf(',');
    if (idx < 0 || idx >= source.length - 1) return null;
    try {
      return base64Decode(source.substring(idx + 1));
    } catch (_) {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final memoryBytes = decodeDataImage(source);
    if (memoryBytes != null) {
      return Image.memory(
        memoryBytes,
        width: width,
        height: height,
        fit: fit,
        errorBuilder: (_, _, _) => _fallback(),
      );
    }

    final asset = assetFor(source);
    if (asset != null) {
      return Image.asset(
        asset,
        width: width,
        height: height,
        fit: fit,
        errorBuilder: (_, _, _) => _fallback(),
      );
    }

    final netUrl = networkUrlFor(source);
    if (netUrl != null) {
      return Image.network(
        netUrl,
        width: width,
        height: height,
        fit: fit,
        loadingBuilder: showLoading
            ? (context, child, progress) {
                if (progress == null) return child;
                return Container(
                  width: width,
                  height: height,
                  color: AppTheme.surfaceMuted,
                  child: const Center(
                    child: SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  ),
                );
              }
            : null,
        errorBuilder: (_, _, _) => _fallback(),
      );
    }

    return _fallback();
  }
}
