import 'package:shared_preferences/shared_preferences.dart';

/// Penyimpanan token sesi Better Auth (Bearer token) secara terpusat.
class TokenStorage {
  TokenStorage._();
  static final TokenStorage instance = TokenStorage._();

  static const String accessTokenKey = 'souqna:access_token';
  static const String _legacyRefreshTokenKey = 'souqna:refresh_token';

  String? _accessToken;

  String? get accessToken => _accessToken;

  bool get hasToken => _accessToken != null && _accessToken!.isNotEmpty;

  Future<void> load() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final raw = sp.getString(accessTokenKey);
      _accessToken = (raw != null && raw.trim().isNotEmpty) ? raw.trim() : null;
      if (sp.containsKey(_legacyRefreshTokenKey)) {
        await sp.remove(_legacyRefreshTokenKey);
      }
    } catch (_) {
      _accessToken = null;
    }
  }

  Future<void> saveAccessToken(String token) async {
    final cleaned = token.trim();
    if (cleaned.isEmpty) return;
    _accessToken = cleaned;
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.setString(accessTokenKey, cleaned);
    } catch (_) {}
  }

  Future<void> clear() async {
    _accessToken = null;
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.remove(accessTokenKey);
      await sp.remove(_legacyRefreshTokenKey);
    } catch (_) {}
  }
}
