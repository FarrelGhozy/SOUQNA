import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import '../config/app_config.dart';
import '../network/api_exception.dart';
import '../network/dio_client.dart';

enum UploadFolder { avatars, stores, products }

class UploadResult {
  final String url;
  final String key;
  final int sizeBytes;
  final String mimeType;

  const UploadResult({
    required this.url,
    required this.key,
    required this.sizeBytes,
    required this.mimeType,
  });
}

class UploadService {
  UploadService({DioClient? client}) : _client = client ?? DioClient.instance;

  static final UploadService instance = UploadService();
  final DioClient _client;

  Future<UploadResult> uploadWebp({
    required Uint8List bytes,
    required String filename,
    required UploadFolder folder,
  }) async {
    if (AppConfig.useMock) {
      final b64 = base64Encode(bytes);
      return UploadResult(
        url: 'data:image/webp;base64,$b64',
        key: '${folder.name}/mock-${DateTime.now().millisecondsSinceEpoch}-$filename',
        sizeBytes: bytes.length,
        mimeType: 'image/webp',
      );
    }

    try {
      final form = FormData.fromMap(<String, dynamic>{
        'folder': folder.name,
        'file': MultipartFile.fromBytes(
          bytes,
          filename: filename,
          contentType: DioMediaType('image', 'webp'),
        ),
      });
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/uploads',
        data: form,
        options: Options(contentType: 'multipart/form-data'),
      );
      final data = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
      final url = (data['url'] ?? '').toString();
      if (url.isEmpty) {
        throw const ApiException('Respons unggah tidak menyertakan URL gambar.');
      }
      return UploadResult(
        url: url,
        key: (data['key'] ?? '').toString(),
        sizeBytes: (data['sizeBytes'] as num?)?.toInt() ?? bytes.length,
        mimeType: (data['mimeType'] ?? 'image/webp').toString(),
      );
    } catch (e) {
      throw ApiException.from(e, 'Gagal mengunggah gambar ke server.');
    }
  }
}
