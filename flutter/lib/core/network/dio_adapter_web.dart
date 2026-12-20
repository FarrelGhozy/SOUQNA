import 'package:dio/browser.dart';
import 'package:dio/dio.dart';

/// Mengaktifkan `withCredentials` di Flutter Web agar cookie Better Auth terkirim.
void configurePlatformDioAdapter(Dio dio) {
  dio.httpClientAdapter = BrowserHttpClientAdapter(withCredentials: true);
}
