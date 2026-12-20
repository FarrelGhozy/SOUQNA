import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import '../config/app_config.dart';
import 'dio_adapter_stub.dart'
    if (dart.library.js_interop) 'dio_adapter_web.dart';
import 'token_storage.dart';

/// Ekstraksi token Better Auth dari header `set-auth-token` atau body `{ token }`.
String? extractAuthToken(Response<dynamic> response) {
  final headerValue = response.headers.value('set-auth-token');
  if (headerValue != null && headerValue.trim().isNotEmpty) {
    return headerValue.trim();
  }
  final data = response.data;
  if (data is Map && data['token'] is String) {
    final bodyToken = (data['token'] as String).trim();
    if (bodyToken.isNotEmpty) return bodyToken;
  }
  return null;
}

bool _isAuthEndpoint(String path) => path.contains('/auth/');

/// Client HTTP Dio terpusat dengan interceptor Better Auth (Bearer + `set-auth-token`).
class DioClient {
  DioClient({Dio? customDio, this.onAuthExpired}) {
    dio = customDio ??
        Dio(
          BaseOptions(
            baseUrl: AppConfig.apiBaseUrl,
            connectTimeout: const Duration(seconds: 10),
            receiveTimeout: const Duration(seconds: 10),
            headers: const {'Content-Type': 'application/json'},
          ),
        );
    if (customDio == null) {
      configurePlatformDioAdapter(dio);
    }
    _attachInterceptors();
  }

  static DioClient instance = DioClient();

  late final Dio dio;
  VoidCallback? onAuthExpired;

  void syncBaseUrl() {
    dio.options.baseUrl = AppConfig.apiBaseUrl;
  }

  void _attachInterceptors() {
    dio.interceptors.add(
      QueuedInterceptorsWrapper(
        onRequest: (options, handler) {
          final token = TokenStorage.instance.accessToken;
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          if (options.data is FormData) {
            options.headers.remove('Content-Type');
          }
          handler.next(options);
        },
        onResponse: (response, handler) async {
          final rotatedToken = response.headers.value('set-auth-token');
          if (rotatedToken != null && rotatedToken.trim().isNotEmpty) {
            await TokenStorage.instance.saveAccessToken(rotatedToken.trim());
          }
          handler.next(response);
        },
        onError: (error, handler) async {
          final status = error.response?.statusCode;
          final path = error.requestOptions.path;
          if (status == 401 && !_isAuthEndpoint(path)) {
            final hadToken = TokenStorage.instance.hasToken;
            await TokenStorage.instance.clear();
            final isSilentCheck = path == '/me' || path.contains('/auth/get-session');
            if (hadToken && !isSilentCheck) {
              onAuthExpired?.call();
            }
          }
          handler.next(error);
        },
      ),
    );
  }
}
