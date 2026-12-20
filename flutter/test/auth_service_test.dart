import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:souqna/core/auth/mock_auth.dart';
import 'package:souqna/core/config/app_config.dart';
import 'package:souqna/core/network/dio_client.dart';
import 'package:souqna/core/network/token_storage.dart';
import 'package:souqna/core/services/auth_service.dart';

class _FakeAdapter implements HttpClientAdapter {
  final List<RequestOptions> requests = [];
  final ResponseBody Function(RequestOptions options) handler;

  _FakeAdapter(this.handler);

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    return handler(options);
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    await TokenStorage.instance.clear();
    await MockAuth.instance.logout();
  });

  tearDown(() {
    AppConfig.setMockMode(true);
  });

  group('AuthService Better Auth & Mock Parity', () {
    test('mode real login memanggil /auth/sign-in/email dan menyimpan header set-auth-token', () async {
      AppConfig.setMockMode(false);
      final adapter = _FakeAdapter((opts) {
        if (opts.path == '/auth/sign-in/email') {
          return ResponseBody.fromString(
            jsonEncode(<String, dynamic>{
              'user': <String, dynamic>{'id': 'u-1', 'email': 'budi@kampus.ac.id', 'name': 'Budi'},
            }),
            200,
            headers: <String, List<String>>{
              Headers.contentTypeHeader: ['application/json'],
              'set-auth-token': ['tok-rotated-123'],
            },
          );
        }
        if (opts.path == '/me') {
          expect(opts.headers['Authorization'], 'Bearer tok-rotated-123');
          return ResponseBody.fromString(
            jsonEncode(<String, dynamic>{
              'data': <String, dynamic>{
                'id': 'u-1',
                'email': 'budi@kampus.ac.id',
                'roles': ['BUYER'],
                'has_store': false,
                'profile': <String, dynamic>{'full_name': 'Budi Kampus'},
              },
            }),
            200,
            headers: <String, List<String>>{Headers.contentTypeHeader: ['application/json']},
          );
        }
        return ResponseBody.fromString(
          jsonEncode(<String, dynamic>{'data': <String, dynamic>{'stores': <dynamic>[], 'total_items': 0}}),
          200,
          headers: <String, List<String>>{Headers.contentTypeHeader: ['application/json']},
        );
      });

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/api/v1'));
      dio.httpClientAdapter = adapter;
      final client = DioClient(customDio: dio);
      final auth = AuthService(client: client);

      final user = await auth.login('Budi@Kampus.ac.id', 'password123');
      expect(user.fullName, 'Budi Kampus');
      expect(TokenStorage.instance.accessToken, 'tok-rotated-123');
      expect(adapter.requests.first.path, '/auth/sign-in/email');
      expect((adapter.requests.first.data as Map)['email'], 'budi@kampus.ac.id');
    });

    test('mode mock menolak kata sandi salah dan email duplikat', () async {
      AppConfig.setMockMode(true);
      final auth = AuthService();

      await expectLater(
        () => auth.login('budi@kampus.ac.id', 'salah123'),
        throwsA(isA<Exception>()),
      );

      await expectLater(
        () => auth.register('Budi Duplikat', 'budi@kampus.ac.id', 'password123'),
        throwsA(isA<Exception>()),
      );
    });

    test('completeGoogleOAuthCallback menyimpan token dan menangani error oauth', () async {
      AppConfig.setMockMode(false);
      final adapter = _FakeAdapter((opts) {
        if (opts.path == '/me') {
          return ResponseBody.fromString(
            jsonEncode(<String, dynamic>{
              'data': <String, dynamic>{
                'id': 'u-g',
                'email': 'google@kampus.ac.id',
                'roles': ['BUYER'],
                'has_store': false,
                'profile': <String, dynamic>{'full_name': 'Civitas Google'},
              },
            }),
            200,
            headers: <String, List<String>>{Headers.contentTypeHeader: ['application/json']},
          );
        }
        return ResponseBody.fromString(
          jsonEncode(<String, dynamic>{'data': <String, dynamic>{'stores': <dynamic>[], 'total_items': 0}}),
          200,
          headers: <String, List<String>>{Headers.contentTypeHeader: ['application/json']},
        );
      });
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/api/v1'));
      dio.httpClientAdapter = adapter;
      final auth = AuthService(client: DioClient(customDio: dio));

      await expectLater(
        () => auth.completeGoogleOAuthCallback(Uri.parse('souqna://auth/callback?error=oauth')),
        throwsA(isA<Exception>()),
      );

      final user = await auth.completeGoogleOAuthCallback(
        Uri.parse('souqna://auth/callback?token=google-tok-777'),
      );
      expect(user?.fullName, 'Civitas Google');
      expect(TokenStorage.instance.accessToken, 'google-tok-777');
    });

    test('signInWithGoogleNative menolak saat mode mock atau GOOGLE_WEB_CLIENT_ID kosong', () async {
      final auth = AuthService();

      AppConfig.setMockMode(true);
      await expectLater(
        auth.signInWithGoogleNative,
        throwsA(isA<Exception>()),
      );

      final previousClientId = AppConfig.googleWebClientId;
      AppConfig.setMockMode(false);
      AppConfig.googleWebClientId = '';
      addTearDown(() => AppConfig.googleWebClientId = previousClientId);

      await expectLater(
        auth.signInWithGoogleNative,
        throwsA(
          predicate<Object>(
            (e) => e.toString().contains('GOOGLE_WEB_CLIENT_ID'),
          ),
        ),
      );
    });

    test('loginWithGoogle mengirim idToken ke /auth/sign-in/social dan menyimpan token sesi', () async {
      AppConfig.setMockMode(false);
      final adapter = _FakeAdapter((opts) {
        if (opts.path == '/auth/sign-in/social') {
          final body = opts.data as Map<String, dynamic>;
          expect(body['provider'], 'google');
          expect((body['idToken'] as Map<String, dynamic>)['token'], 'fake-id-token-123');
          return ResponseBody.fromString(
            jsonEncode(<String, dynamic>{
              'user': <String, dynamic>{'id': 'u-g2', 'email': 'mhs@unida.gontor.ac.id', 'name': 'Mhs'},
            }),
            200,
            headers: <String, List<String>>{
              Headers.contentTypeHeader: ['application/json'],
              'set-auth-token': ['native-session-tok'],
            },
          );
        }
        if (opts.path == '/me') {
          expect(opts.headers['Authorization'], 'Bearer native-session-tok');
          return ResponseBody.fromString(
            jsonEncode(<String, dynamic>{
              'data': <String, dynamic>{
                'id': 'u-g2',
                'email': 'mhs@unida.gontor.ac.id',
                'roles': ['BUYER'],
                'has_store': false,
                'profile': <String, dynamic>{'full_name': 'Mahasiswa UNIDA'},
              },
            }),
            200,
            headers: <String, List<String>>{Headers.contentTypeHeader: ['application/json']},
          );
        }
        return ResponseBody.fromString(
          jsonEncode(<String, dynamic>{'data': <String, dynamic>{'stores': <dynamic>[], 'total_items': 0}}),
          200,
          headers: <String, List<String>>{Headers.contentTypeHeader: ['application/json']},
        );
      });
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/api/v1'));
      dio.httpClientAdapter = adapter;
      final auth = AuthService(client: DioClient(customDio: dio));

      final user = await auth.loginWithGoogle('fake-id-token-123');
      expect(user.fullName, 'Mahasiswa UNIDA');
      expect(TokenStorage.instance.accessToken, 'native-session-tok');
      expect(adapter.requests.first.path, '/auth/sign-in/social');
    });
  });
}
