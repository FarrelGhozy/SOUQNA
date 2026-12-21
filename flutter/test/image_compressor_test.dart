import 'dart:typed_data';
import 'package:flutter_test/flutter_test.dart';
import 'package:souqna/core/config/app_config.dart';
import 'package:souqna/core/services/upload_service.dart';
import 'package:souqna/core/utils/image_compressor.dart';

void main() {
  group('ImageCompressor & UploadService', () {
    test('formatFileSize memformat byte/KB/MB dengan rapi', () {
      expect(ImageCompressor.formatFileSize(512), '512 B');
      expect(ImageCompressor.formatFileSize(86 * 1024), '86 KB');
      expect(ImageCompressor.formatFileSize((2.4 * 1024 * 1024).round()), '2.4 MB');
    });

    test('buildWebpFilename mengubah ekstensi ke .webp dan membersihkan karakter asing', () {
      expect(ImageCompressor.buildWebpFilename('foto produk!.JPG'), 'foto-produk-.webp');
      expect(ImageCompressor.buildWebpFilename('logo'), 'logo.webp');
    });

    test('isValidWebpBytes memeriksa header RIFF....WEBP secara akurat', () {
      final valid = Uint8List.fromList([
        0x52, 0x49, 0x46, 0x46, // RIFF
        0x08, 0x00, 0x00, 0x00,
        0x57, 0x45, 0x42, 0x50, // WEBP
        0x56, 0x50, 0x38, 0x20,
      ]);
      final png = Uint8List.fromList([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
      expect(ImageCompressor.isValidWebpBytes(valid), isTrue);
      expect(ImageCompressor.isValidWebpBytes(png), isFalse);
    });

    test('preset menjaga batas ukuran sesuai spesifikasi seragam web', () {
      expect(ImageCompressor.presets[ImagePreset.avatar]!.maxSide, 512);
      expect(ImageCompressor.presets[ImagePreset.avatar]!.targetMaxBytes, 150 * 1024);
      expect(ImageCompressor.presets[ImagePreset.storeLogo]!.maxSide, 512);
      expect(ImageCompressor.presets[ImagePreset.storeLogo]!.targetMaxBytes, 150 * 1024);
      expect(ImageCompressor.presets[ImagePreset.product]!.maxSide, 1200);
      expect(ImageCompressor.presets[ImagePreset.product]!.targetMaxBytes, 300 * 1024);
    });

    test('UploadService mode mock mengembalikan data:image/webp;base64', () async {
      AppConfig.setMockMode(true);
      final bytes = Uint8List.fromList([0x52, 0x49, 0x46, 0x46]);
      final res = await UploadService.instance.uploadWebp(
        bytes: bytes,
        filename: 'logo.webp',
        folder: UploadFolder.stores,
      );
      expect(res.mimeType, 'image/webp');
      expect(res.url.startsWith('data:image/webp;base64,'), isTrue);
      expect(res.key.startsWith('stores/mock-'), isTrue);
    });
  });
}
