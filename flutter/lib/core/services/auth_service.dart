import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:url_launcher/url_launcher.dart';
import '../auth/mock_auth.dart';
import '../config/app_config.dart';
import '../mappers/auth_mapper.dart';
import '../mocks/mock_store.dart';
import '../models/app_models.dart';
import '../network/api_exception.dart';
import '../network/dio_client.dart';
import '../network/token_storage.dart';
import 'cart_service.dart';

/// Service autentikasi dual-mode:
/// - Real mode: Better Auth (`/auth/sign-in/email`, `/sign-up/email`, `/sign-out`,
///   `/get-session`, `/request-password-reset`, `/reset-password`, `/change-password`,
///   dan Google OAuth `/sign-in/social` + bridge mobile `souqna://auth/callback`).
/// - Mock mode: `MockAuth` berbasis `SharedPreferences` + seed `assets/mocks/users.json`.
class AuthService {
  AuthService({
    DioClient? client,
    CartService? cartService,
  })  : _client = client ?? DioClient.instance,
        _cart = cartService ?? CartService(client: client);

  final DioClient _client;
  final CartService _cart;
  static bool _googleInitialized = false;

  Future<void> _ensureGoogleInitialized() async {
    if (_googleInitialized) return;
    final serverClientId = AppConfig.googleWebClientId.trim();
    if (serverClientId.isEmpty) {
      throw const ApiException(
        'Konfigurasi GOOGLE_WEB_CLIENT_ID belum diisi di flutter/.env.',
      );
    }
    await GoogleSignIn.instance.initialize(serverClientId: serverClientId);
    _googleInitialized = true;
  }

  Future<UserMock> login(String email, [String password = 'password123']) async {
    if (AppConfig.useMock) {
      final user = await MockAuth.instance.loginWithEmail(email, password);
      await _cart.mergeGuestCart(user.id);
      return user;
    }

    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/auth/sign-in/email',
        data: <String, dynamic>{
          'email': email.trim().toLowerCase(),
          'password': password,
        },
      );
      final token = extractAuthToken(res);
      if (token != null) {
        await TokenStorage.instance.saveAccessToken(token);
      }

      await _cart.mergeGuestCartToServer();
      final me = await getMe();
      if (me != null) {
        await _cart.syncCount();
        return me;
      }

      final fallback = mapUserPayload(res.data ?? const <String, dynamic>{});
      await MockAuth.instance.setSessionUser(fallback);
      await _cart.syncCount();
      return fallback;
    } catch (e) {
      throw ApiException.from(e, 'Email atau kata sandi tidak cocok.');
    }
  }

  Future<UserMock> register(String name, String email, [String password = 'password123']) async {
    if (AppConfig.useMock) {
      final user = await MockAuth.instance.register(name, email, password);
      await _cart.mergeGuestCart(user.id);
      return user;
    }

    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/auth/sign-up/email',
        data: <String, dynamic>{
          'name': name.trim(),
          'email': email.trim().toLowerCase(),
          'password': password,
        },
      );
      final token = extractAuthToken(res);
      if (token != null) {
        await TokenStorage.instance.saveAccessToken(token);
      }

      await _cart.mergeGuestCartToServer();
      final me = await getMe();
      if (me != null) {
        await _cart.syncCount();
        return me;
      }

      final fallback = mapUserPayload(
        res.data ?? const <String, dynamic>{},
        fallbackName: name.trim(),
      );
      await MockAuth.instance.setSessionUser(fallback);
      await _cart.syncCount();
      return fallback;
    } catch (e) {
      throw ApiException.from(e, 'Pendaftaran akun gagal.');
    }
  }

  Future<UserMock> loginAs(String role) async {
    if (!AppConfig.useMock) {
      const presetEmails = {
        'buyer': 'budi@kampus.ac.id',
        'merchant': 'siti@kantin.id',
        'admin': 'admin@souqna.id',
      };
      return login(presetEmails[role] ?? presetEmails['buyer']!, 'password123');
    }
    final user = await MockAuth.instance.loginAs(role);
    await _cart.mergeGuestCart(user.id);
    return user;
  }

  /// Memulai login Google OAuth Better Auth:
  /// - Web: redirect browser langsung ke `Uri.base.origin` (cookie Better Auth otomatis terbaca).
  /// - Android: buka Custom Tabs/browser eksternal dengan `callbackURL` ke bridge backend
  ///   `/api/v1/mobile/oauth-callback`, lalu redirect kembali ke `souqna://auth/callback?token=...`.
  Future<void> startGoogleOAuth() async {
    if (AppConfig.useMock) {
      throw const ApiException('Login Google OAuth hanya tersedia pada mode backend nyata.');
    }

    try {
      final callbackURL = kIsWeb
          ? '${Uri.base.origin}/'
          : '${AppConfig.apiOrigin}/api/v1/mobile/oauth-callback';
      final errorCallbackURL = kIsWeb
          ? '${Uri.base.origin}/?error=oauth'
          : '${AppConfig.oauthCallbackUri}?error=oauth';

      final res = await _client.dio.post<Map<String, dynamic>>(
        '/auth/sign-in/social',
        data: <String, dynamic>{
          'provider': 'google',
          'callbackURL': callbackURL,
          'errorCallbackURL': errorCallbackURL,
          'disableRedirect': true,
        },
      );

      final rawUrl = res.data?['url']?.toString() ?? '';
      final authUri = Uri.tryParse(rawUrl);
      if (authUri == null || !(authUri.scheme == 'https' || authUri.scheme == 'http')) {
        throw const ApiException('Server tidak mengembalikan URL otorisasi Google yang valid.');
      }

      if (kIsWeb) {
        final ok = await launchUrl(authUri, webOnlyWindowName: '_self');
        if (!ok) {
          throw const ApiException('Tidak dapat membuka halaman otorisasi Google.');
        }
      } else {
        final ok = await launchUrl(authUri, mode: LaunchMode.externalApplication);
        if (!ok) {
          throw const ApiException('Tidak dapat membuka browser untuk login Google.');
        }
      }
    } catch (e) {
      throw ApiException.from(e, 'Gagal memulai login dengan Google.');
    }
  }

  /// Menyelesaikan callback deep link Android (`souqna://auth/callback?token=...`).
  Future<UserMock?> completeGoogleOAuthCallback(Uri uri) async {
    if (uri.scheme != AppConfig.oauthScheme || uri.host != 'auth') return null;

    final errParam = uri.queryParameters['error'];
    if (errParam != null && errParam.isNotEmpty) {
      throw const ApiException('Login dengan Google gagal atau dibatalkan.');
    }

    final token = uri.queryParameters['token']?.trim();
    if (token == null || token.isEmpty) {
      throw const ApiException('Token sesi Google tidak ditemukan pada tautan kembali.');
    }

    await TokenStorage.instance.saveAccessToken(token);
    await _cart.mergeGuestCartToServer();
    final me = await getMe();
    await _cart.syncCount();
    return me;
  }

  /// Login Google SDK native untuk Android (Credential Manager, tanpa redirect browser).
  /// Mengembalikan `null` jika pengguna membatalkan pemilih akun Google.
  Future<UserMock?> signInWithGoogleNative() async {
    if (kIsWeb) {
      throw const ApiException('Gunakan alur OAuth browser pada platform Web.');
    }
    if (AppConfig.useMock) {
      throw const ApiException('Login Google hanya tersedia pada mode backend nyata.');
    }

    await _ensureGoogleInitialized();
    final googleSignIn = GoogleSignIn.instance;
    if (!googleSignIn.supportsAuthenticate()) {
      throw const ApiException('Perangkat ini tidak mendukung autentikasi Google native.');
    }

    try {
      final account = await googleSignIn.authenticate();
      final idToken = account.authentication.idToken?.trim() ?? '';
      if (idToken.isEmpty) {
        throw const ApiException(
          'Token identitas Google tidak diterima. Pastikan GOOGLE_WEB_CLIENT_ID benar.',
        );
      }
      return await loginWithGoogle(idToken);
    } on GoogleSignInException catch (e) {
      if (e.code == GoogleSignInExceptionCode.canceled) {
        return null;
      }
      final detail = e.description?.trim();
      final msg = detail != null && detail.isNotEmpty
          ? 'Login Google gagal: $detail'
          : 'Login Google gagal. Pastikan OAuth Client Android dan SHA-1 sudah terdaftar.';
      throw ApiException(msg, code: e.code.name);
    } catch (e) {
      throw ApiException.from(e, 'Login Google gagal.');
    }
  }

  /// Alternatif login Google dengan ID token langsung (dipakai SDK native maupun uji API).
  Future<UserMock> loginWithGoogle(String idToken) async {
    if (AppConfig.useMock) {
      throw const ApiException('Login Google hanya tersedia pada mode backend nyata.');
    }
    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/auth/sign-in/social',
        data: <String, dynamic>{
          'provider': 'google',
          'idToken': <String, dynamic>{'token': idToken},
        },
      );
      final token = extractAuthToken(res);
      if (token != null) await TokenStorage.instance.saveAccessToken(token);
      await _cart.mergeGuestCartToServer();
      final me = await getMe();
      if (me != null) return me;
      final fallback = mapUserPayload(res.data ?? const <String, dynamic>{});
      await MockAuth.instance.setSessionUser(fallback);
      return fallback;
    } catch (e) {
      throw ApiException.from(e, 'Login Google gagal.');
    }
  }

  Future<UserMock?> getMe() async {
    if (AppConfig.useMock) return MockAuth.instance.session.value;

    try {
      if (!TokenStorage.instance.hasToken) {
        final sessionRes = await _client.dio.get<Map<String, dynamic>>('/auth/get-session');
        final payload = sessionRes.data;
        if (payload == null || payload['user'] == null) {
          if (MockAuth.instance.session.value != null) {
            await MockAuth.instance.logout();
          }
          return null;
        }
        final sessionObj = payload['session'];
        final sessionToken = extractAuthToken(sessionRes) ??
            (sessionObj is Map && sessionObj['token'] is String
                ? (sessionObj['token'] as String).trim()
                : null);
        if (sessionToken != null && sessionToken.isNotEmpty) {
          await TokenStorage.instance.saveAccessToken(sessionToken);
        }
        await _cart.mergeGuestCartToServer();
      }

      final res = await _client.dio.get<Map<String, dynamic>>('/me');
      final data = res.data?['data'];
      if (data is! Map<String, dynamic>) return null;
      final user = mapUserPayload(data);
      await MockAuth.instance.setSessionUser(user);
      return user;
    } catch (_) {
      if (MockAuth.instance.session.value != null || TokenStorage.instance.hasToken) {
        await MockAuth.instance.logout();
      }
      return null;
    }
  }

  Future<UserMock> updateMe({
    String? fullName,
    String? phone,
    String? defaultLocation,
    String? avatarUrl,
  }) async {
    if (AppConfig.useMock) {
      return MockAuth.instance.updateProfile(
        fullName: fullName,
        phone: phone,
        defaultLocation: defaultLocation,
        avatarUrl: avatarUrl,
      );
    }

    if (!TokenStorage.instance.hasToken) throw const ApiException('Belum login.');
    try {
      final res = await _client.dio.patch<Map<String, dynamic>>(
        '/me',
        data: <String, dynamic>{
          if (fullName != null) 'full_name': fullName.trim(),
          if (phone != null) 'phone': phone.trim(),
          if (defaultLocation != null) 'default_location': defaultLocation.trim(),
          if (avatarUrl != null) 'avatar_url': avatarUrl.trim(),
        },
      );
      final prof = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
      final cur = MockAuth.instance.session.value;
      final nextAvatar = prof['avatar_url']?.toString();
      final updated = (cur ??
              const UserMock(
                id: '',
                fullName: 'User',
                email: '',
                role: 'buyer',
                hasStore: false,
              ))
          .copyWith(
        fullName: prof['full_name']?.toString() ?? fullName,
        phone: prof['phone']?.toString(),
        defaultLocation: prof['default_location']?.toString(),
        avatarUrl: (nextAvatar != null && nextAvatar.isNotEmpty) ? nextAvatar : null,
        clearAvatarUrl: avatarUrl != null && avatarUrl.trim().isEmpty,
      );
      await MockAuth.instance.setSessionUser(updated);
      return updated;
    } catch (e) {
      throw ApiException.from(e, 'Gagal memperbarui profil.');
    }
  }

  Future<Map<String, dynamic>> forgotPassword(String email) async {
    final normalized = email.trim().toLowerCase();
    if (!MockAuth.instance.validEmail(normalized)) {
      throw const ApiException('Masukkan alamat email kampus yang valid.');
    }

    if (AppConfig.useMock) {
      await MockStore.instance.delay(45);
      return <String, dynamic>{
        'ok': true,
        'debug_token': 'demo-reset-${DateTime.now().millisecondsSinceEpoch}',
        'message':
            'Jika alamat email terdaftar dalam sistem, petunjuk pemulihan kata sandi telah disiapkan.',
      };
    }

    try {
      final redirectTo = kIsWeb
          ? '${Uri.base.origin}/reset-password'
          : '${AppConfig.apiOrigin}/reset-password';
      await _client.dio.post<Map<String, dynamic>>(
        '/auth/request-password-reset',
        data: <String, dynamic>{
          'email': normalized,
          'redirectTo': redirectTo,
        },
      );
      return <String, dynamic>{
        'ok': true,
        'message':
            'Jika alamat email terdaftar, instruksi pemulihan kata sandi telah diproses.',
      };
    } catch (e) {
      throw ApiException.from(e, 'Gagal mengirim permintaan pemulihan kata sandi.');
    }
  }

  Future<Map<String, dynamic>> resetPassword(String token, String newPassword) async {
    if (newPassword.length < 6) {
      throw const ApiException('Kata sandi baru minimal 6 karakter.');
    }

    if (AppConfig.useMock) {
      await MockStore.instance.delay(45);
      return <String, dynamic>{
        'ok': true,
        'message': 'Kata sandi simulasi berhasil diperbarui. Silakan masuk kembali.',
      };
    }

    try {
      await _client.dio.post<Map<String, dynamic>>(
        '/auth/reset-password',
        data: <String, dynamic>{
          'token': token.trim(),
          'newPassword': newPassword,
        },
      );
      return <String, dynamic>{
        'ok': true,
        'message': 'Kata sandi berhasil diatur ulang. Silakan masuk dengan kata sandi baru Anda.',
      };
    } catch (e) {
      throw ApiException.from(e, 'Gagal mengatur ulang kata sandi.');
    }
  }

  Future<void> changePassword(String currentPassword, String newPassword) async {
    if (newPassword.length < 6) {
      throw const ApiException('Kata sandi baru minimal 6 karakter.');
    }
    if (AppConfig.useMock) {
      await MockStore.instance.delay(40);
      return;
    }
    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/auth/change-password',
        data: <String, dynamic>{
          'currentPassword': currentPassword,
          'newPassword': newPassword,
          'revokeOtherSessions': true,
        },
      );
      final rotated = extractAuthToken(res);
      if (rotated != null) {
        await TokenStorage.instance.saveAccessToken(rotated);
      }
    } catch (e) {
      throw ApiException.from(e, 'Gagal mengubah kata sandi.');
    }
  }

  Future<void> logout() async {
    if (!AppConfig.useMock) {
      try {
        await _client.dio.post<Map<String, dynamic>>('/auth/sign-out', data: const <String, dynamic>{});
      } catch (_) {}
      if (!kIsWeb && _googleInitialized) {
        try {
          await GoogleSignIn.instance.signOut();
        } catch (_) {}
      }
    }
    CartService.cartCount.value = 0;
    await MockAuth.instance.logout();
  }
}
