import 'package:dio/dio.dart';
import '../config/app_config.dart';

/// Exception terstruktur untuk seluruh error jaringan & bisnis dari layer services.
class ApiException implements Exception {
  final String message;
  final int? statusCode;
  final String? code;

  const ApiException(this.message, {this.statusCode, this.code});

  @override
  String toString() => message;

  static ApiException from(Object error, [String fallback = 'Terjadi kesalahan pada server.']) {
    if (error is ApiException) return error;

    if (error is DioException) {
      final status = error.response?.statusCode;
      final data = error.response?.data;
      if (data is Map) {
        final errCode = data['code']?.toString() ??
            (data['error'] is Map ? (data['error'] as Map)['code']?.toString() : null);
        final msg = data['message']?.toString() ??
            (data['error'] is String ? data['error']?.toString() : null) ??
            (data['error'] is Map ? (data['error'] as Map)['message']?.toString() : null);
        if (msg != null && msg.trim().isNotEmpty) {
          return ApiException(msg.trim(), statusCode: status, code: errCode);
        }
      }

      if (error.type == DioExceptionType.connectionTimeout ||
          error.type == DioExceptionType.receiveTimeout ||
          error.type == DioExceptionType.sendTimeout ||
          error.type == DioExceptionType.connectionError) {
        return ApiException(
          'Tidak dapat terhubung ke server (${AppConfig.apiBaseUrl}). '
          'Pastikan backend berjalan, perangkat dalam jaringan Tailscale, atau gunakan adb reverse.',
          statusCode: status,
          code: 'NETWORK_ERROR',
        );
      }

      if (error.message != null && error.message!.trim().isNotEmpty) {
        return ApiException(error.message!.trim(), statusCode: status);
      }
    }

    final raw = error is Exception ? error.toString().replaceFirst('Exception: ', '') : error.toString();
    return ApiException(raw.trim().isNotEmpty ? raw.trim() : fallback);
  }
}
