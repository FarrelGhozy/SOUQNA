/// Konfigurasi runtime aplikasi SOUQNA (dibaca dari `--dart-define-from-file=.env`).
/// Tanpa secret server; aman untuk klien Android dan Web.
class AppConfig {
  AppConfig._();

  static bool useMock = const bool.fromEnvironment('USE_MOCK', defaultValue: true);

  static String apiBaseUrl = const String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:3000/api/v1',
  );

  static String oauthScheme = const String.fromEnvironment(
    'OAUTH_SCHEME',
    defaultValue: 'souqna',
  );

  /// Client ID Web Google (publik, bukan secret) — dipakai sebagai `serverClientId`
  /// pada SDK native `google_sign_in` Android agar `idToken` cocok dengan backend.
  static String googleWebClientId = const String.fromEnvironment(
    'GOOGLE_WEB_CLIENT_ID',
    defaultValue: '',
  );

  static String get oauthCallbackUri => '$oauthScheme://auth/callback';

  /// Origin tanpa path `/api/v1`, dipakai untuk `/uploads/...` dan `/api/v1/mobile/oauth-callback`.
  static String get apiOrigin {
    final uri = Uri.tryParse(apiBaseUrl);
    if (uri != null && uri.hasScheme && uri.host.isNotEmpty) {
      return uri.origin;
    }
    return 'http://localhost:3000';
  }

  static void setMockMode(bool mock) {
    useMock = mock;
  }
}
