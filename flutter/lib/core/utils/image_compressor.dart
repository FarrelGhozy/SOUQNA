import 'dart:typed_data';
import 'package:flutter_image_compress/flutter_image_compress.dart';

enum ImagePreset { avatar, storeLogo, product }

class ImagePresetConfig {
  final int maxSide;
  final int targetMaxBytes;
  final List<int> qualities;

  const ImagePresetConfig({
    required this.maxSide,
    required this.targetMaxBytes,
    required this.qualities,
  });
}

class CompressedImageResult {
  final Uint8List bytes;
  final String filename;
  final int originalSize;
  final int compressedSize;

  const CompressedImageResult({
    required this.bytes,
    required this.filename,
    required this.originalSize,
    required this.compressedSize,
  });
}

/// Mesin kompresi gambar client-side ke format WebP seragam sebelum upload ke S3.
/// Android memakai API native `Bitmap.compress(WEBP)` (tanpa NDK); Web memakai Canvas API.
class ImageCompressor {
  ImageCompressor._();

  static const int maxRawImageBytes = 15 * 1024 * 1024; // 15 MB

  static const Map<ImagePreset, ImagePresetConfig> presets = {
    ImagePreset.avatar: ImagePresetConfig(
      maxSide: 512,
      targetMaxBytes: 150 * 1024, // 150 KB
      qualities: [82, 72, 62, 55],
    ),
    ImagePreset.storeLogo: ImagePresetConfig(
      maxSide: 512,
      targetMaxBytes: 150 * 1024, // 150 KB
      qualities: [82, 72, 62, 55],
    ),
    ImagePreset.product: ImagePresetConfig(
      maxSide: 1200,
      targetMaxBytes: 300 * 1024, // 300 KB
      qualities: [82, 72, 62, 55],
    ),
  };

  static String formatFileSize(int bytes) {
    if (bytes < 0) return '0 B';
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).round()} KB';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  static String buildWebpFilename(String originalName) {
    final withoutExt = originalName.replaceFirst(RegExp(r'\.[^.]+$'), '');
    final sanitized = withoutExt.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '-');
    return '${sanitized.isEmpty ? 'gambar' : sanitized}.webp';
  }

  static bool isValidWebpBytes(Uint8List bytes) {
    if (bytes.length < 12) return false;
    return bytes[0] == 0x52 && // R
        bytes[1] == 0x49 && // I
        bytes[2] == 0x46 && // F
        bytes[3] == 0x46 && // F
        bytes[8] == 0x57 && // W
        bytes[9] == 0x45 && // E
        bytes[10] == 0x42 && // B
        bytes[11] == 0x50; // P
  }

  static bool shouldContinueQualityLoop({
    required int currentBytes,
    required int targetMaxBytes,
  }) =>
      currentBytes > targetMaxBytes;

  static Future<CompressedImageResult> compressToWebp(
    Uint8List rawBytes, {
    required String filename,
    required ImagePreset preset,
  }) async {
    if (rawBytes.isEmpty) {
      throw Exception('Berkas gambar kosong.');
    }
    if (rawBytes.length > maxRawImageBytes) {
      throw Exception('Ukuran gambar awal maksimal 15 MB sebelum kompresi.');
    }

    final cfg = presets[preset]!;
    Uint8List? best;

    for (final q in cfg.qualities) {
      final out = await FlutterImageCompress.compressWithList(
        rawBytes,
        minWidth: cfg.maxSide,
        minHeight: cfg.maxSide,
        quality: q,
        format: CompressFormat.webp,
        autoCorrectionAngle: true,
        keepExif: false,
      );
      best = out;
      if (!shouldContinueQualityLoop(
        currentBytes: out.length,
        targetMaxBytes: cfg.targetMaxBytes,
      )) {
        break;
      }
    }

    if (best != null &&
        shouldContinueQualityLoop(
          currentBytes: best.length,
          targetMaxBytes: cfg.targetMaxBytes,
        ) &&
        cfg.maxSide > 320) {
      final smallerSide = (cfg.maxSide * 0.8).round();
      for (final q in const [72, 58]) {
        final out = await FlutterImageCompress.compressWithList(
          rawBytes,
          minWidth: smallerSide,
          minHeight: smallerSide,
          quality: q,
          format: CompressFormat.webp,
          autoCorrectionAngle: true,
          keepExif: false,
        );
        best = out;
        if (!shouldContinueQualityLoop(
          currentBytes: out.length,
          targetMaxBytes: cfg.targetMaxBytes,
        )) {
          break;
        }
      }
    }

    if (best == null || best.isEmpty || !isValidWebpBytes(best)) {
      throw Exception(
        'Gagal mengonversi gambar ke WebP. Coba pilih foto berformat JPEG/PNG lain.',
      );
    }

    return CompressedImageResult(
      bytes: best,
      filename: buildWebpFilename(filename),
      originalSize: rawBytes.length,
      compressedSize: best.length,
    );
  }
}
