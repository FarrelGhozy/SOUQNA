import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../api/api_client.dart';
import '../models/app_models.dart';

// Mock-auth dummy — satu-satunya sumber sesi. Guard baca dari sini,
// bukan dari input user. Role tidak pernah ditulis dari form.
class MockAuth {
  MockAuth._();
  static final instance = MockAuth._();

  final ValueNotifier<UserMock?> session = ValueNotifier(null);
  final ValueNotifier<bool> sellerMode = ValueNotifier(false);
  static const _key = 'souqna:session';
  static const _extraKey = 'souqna:extra-users';
  static const _ovKey = 'souqna:profile-overrides';
  static const _modeKey = 'souqna:seller-mode';
  static const _accessTokenKey = 'souqna:access_token';
  static const _refreshTokenKey = 'souqna:refresh_token';
  static const _passKey = 'souqna:mock-passwords';

  String? _accessToken;
  String? _refreshToken;

  String? get accessToken => _accessToken;
  String? get refreshToken => _refreshToken;

  Future<void> saveTokens(String accessToken, [String? refreshToken]) async {
    _accessToken = accessToken;
    if (refreshToken != null) _refreshToken = refreshToken;
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.setString(_accessTokenKey, accessToken);
      if (refreshToken != null) await sp.setString(_refreshTokenKey, refreshToken);
    } catch (_) {}
  }

  Future<void> clearTokens() async {
    _accessToken = null;
    _refreshToken = null;
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.remove(_accessTokenKey);
      await sp.remove(_refreshTokenKey);
    } catch (_) {}
  }

  bool _loaded = false;

  UserMock _applyOverride(UserMock u, SharedPreferences sp) {
    final ov = sp.getString('$_ovKey:${u.id}');
    if (ov == null || ov.isEmpty) return u;

    if (ov.startsWith('{')) {
      try {
        final map = jsonDecode(ov) as Map<String, dynamic>;
        var res = u;
        if (map['fullName'] != null && map['fullName'].toString().isNotEmpty) {
          res = res.copyWith(fullName: map['fullName'].toString());
        }
        if (map['phone'] != null) res = res.copyWith(phone: map['phone'].toString());
        if (map['defaultLocation'] != null) res = res.copyWith(defaultLocation: map['defaultLocation'].toString());
        if (map['avatarUrl'] != null && map['avatarUrl'].toString().isNotEmpty) {
          res = res.copyWith(avatarUrl: map['avatarUrl'].toString());
        }
        if (map['hasStore'] != null) {
          res = res.copyWith(
            hasStore: map['hasStore'] == true,
            storeId: map['storeId']?.toString().isNotEmpty == true ? map['storeId'].toString() : null,
            role: map['role']?.toString().isNotEmpty == true ? map['role'].toString() : res.role,
          );
        }
        return res;
      } catch (_) {}
    }

    final parts = ov.split('|');
    var res = u;
    if (parts.isNotEmpty && parts[0].isNotEmpty) res = res.copyWith(fullName: parts[0]);
    if (parts.length > 1 && parts[1].isNotEmpty) res = res.copyWith(phone: parts[1]);
    if (parts.length > 2 && parts[2].isNotEmpty) res = res.copyWith(defaultLocation: parts[2]);
    if (parts.length > 3 && parts[3].isNotEmpty) res = res.copyWith(avatarUrl: parts[3]);
    return res;
  }

  Future<void> ensureLoaded() async {
    if (_loaded) return;
    _loaded = true;
    try {
      if (useMock) {
        await ApiClient.ensureMocksLoaded();
      }
      final sp = await SharedPreferences.getInstance();
      _accessToken = sp.getString(_accessTokenKey);
      _refreshToken = sp.getString(_refreshTokenKey);

      if (!useMock) {
        final raw = sp.getString(_key);
        if (raw != null) {
          try {
            final data = jsonDecode(raw) as Map<String, dynamic>;
            final u = UserMock(
              id: data['id']?.toString() ?? '',
              fullName: data['name']?.toString() ?? 'User',
              email: (data['email']?.toString() ?? '').toLowerCase().trim(),
              role: data['role']?.toString() ?? 'buyer',
              hasStore: data['hasStore'] == true,
              storeId: data['storeId']?.toString().isNotEmpty == true ? data['storeId']?.toString() : null,
              phone: data['phone']?.toString().isNotEmpty == true ? data['phone']?.toString() : null,
              defaultLocation: data['defaultLocation']?.toString().isNotEmpty == true ? data['defaultLocation']?.toString() : null,
              avatarUrl: data['avatarUrl']?.toString().isNotEmpty == true ? data['avatarUrl']?.toString() : null,
            );
            session.value = u;
            await _loadSellerMode(u.id);
          } catch (_) {}
        }
        return;
      }

      // Muat daftar extra-users secara terstruktur (JSON)
      final extraRaw = sp.getString(_extraKey);
      if (extraRaw != null && extraRaw.isNotEmpty) {
        try {
          final decoded = jsonDecode(extraRaw);
          if (decoded is List) {
            _extras.clear();
            for (final item in decoded) {
              if (item is Map<String, dynamic>) {
                _extras.add(UserMock(
                  id: item['id']?.toString() ?? '',
                  fullName: item['name']?.toString() ?? 'User',
                  email: (item['email']?.toString() ?? '').toLowerCase().trim(),
                  role: item['role']?.toString() ?? 'buyer',
                  hasStore: item['hasStore'] == true,
                  storeId: item['storeId']?.toString().isNotEmpty == true ? item['storeId']?.toString() : null,
                  avatarUrl: item['avatarUrl']?.toString(),
                ));
              }
            }
          }
        } catch (_) {}
      }

      final raw = sp.getString(_key);
      if (raw != null) {
        try {
          final data = jsonDecode(raw) as Map<String, dynamic>;
          final id = data['id']?.toString() ?? '';
          var u = _findById(id);
          if (u == null) {
            u = UserMock(
              id: id,
              fullName: data['name']?.toString() ?? 'User',
              email: (data['email']?.toString() ?? '').toLowerCase().trim(),
              role: data['role']?.toString() ?? 'buyer',
              hasStore: data['hasStore'] == true,
              storeId: data['storeId']?.toString().isNotEmpty == true ? data['storeId']?.toString() : null,
              avatarUrl: data['avatarUrl']?.toString(),
            );
          }
          if (data['hasStore'] == true && !u.hasStore) {
            u = u.copyWith(
              hasStore: true,
              storeId: data['storeId']?.toString().isNotEmpty == true ? data['storeId']?.toString() : u.storeId,
              role: data['role']?.toString() ?? u.role,
            );
          }
          session.value = _applyOverride(u, sp);
          await _loadSellerMode(session.value!.id);
        } catch (_) {}
      }
    } catch (_) {}
  }

  UserMock? _findById(String id) {
    for (final u in _extras) {
      if (u.id == id) return u;
    }
    for (final u in ApiClient.seedUsers) {
      if (u.id == id) return u;
    }
    return null;
  }

  Future<void> setSessionUser(UserMock user) async {
    session.value = user;
    await _persist();
    await _loadSellerMode(user.id);
  }

  Future<void> _persist() async {
    try {
      final sp = await SharedPreferences.getInstance();
      final s = session.value;
      if (s == null) {
        await sp.remove(_key);
      } else {
        final map = {
          'id': s.id,
          'name': s.fullName,
          'email': s.email,
          'role': s.role,
          'hasStore': s.hasStore,
          'storeId': s.storeId ?? '',
          'phone': s.phone ?? '',
          'defaultLocation': s.defaultLocation ?? '',
          'avatarUrl': s.avatarUrl ?? '',
        };
        await sp.setString(_key, jsonEncode(map));
      }
    } catch (_) {}
  }

  String _modeKeyFor(String userId) => '$_modeKey:$userId';

  Future<void> _loadSellerMode(String userId) async {
    try {
      final sp = await SharedPreferences.getInstance();
      sellerMode.value = sp.getBool(_modeKeyFor(userId)) ?? false;
      // Tanpa toko tidak boleh mode penjual.
      if (session.value?.hasStore != true) sellerMode.value = false;
    } catch (_) {
      sellerMode.value = false;
    }
  }

  /// Mode penjual per-user (UI state, bukan otorisasi). Guard tetap cek hasStore.
  Future<void> setSellerMode(bool active) async {
    final s = session.value;
    if (s == null || !s.hasStore) {
      sellerMode.value = false;
      return;
    }
    sellerMode.value = active;
    try {
      final sp = await SharedPreferences.getInstance();
      await sp.setBool(_modeKeyFor(s.id), active);
    } catch (_) {}
  }

  final List<UserMock> _extras = [];

  Future<void> _saveExtras(SharedPreferences sp) async {
    try {
      final list = _extras
          .map((u) => {
                'id': u.id,
                'name': u.fullName,
                'email': u.email,
                'role': u.role,
                'hasStore': u.hasStore,
                'storeId': u.storeId ?? '',
                'avatarUrl': u.avatarUrl ?? '',
                'phone': u.phone ?? '',
                'defaultLocation': u.defaultLocation ?? '',
              })
          .toList();
      await sp.setString(_extraKey, jsonEncode(list));
    } catch (_) {}
  }

  UserMock? _findByEmail(String email) {
    final e = email.trim().toLowerCase();
    for (final u in _extras) {
      if (u.email.toLowerCase().trim() == e) return u;
    }
    for (final u in ApiClient.seedUsers) {
      if (u.email.toLowerCase().trim() == e) return u;
    }
    return null;
  }

  bool validEmail(String email) =>
      RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(email.trim());

  /// Login mock: validasi kata sandi (default preset 'password123').
  Future<UserMock> loginWithEmail(String email, [String password = 'password123']) async {
    await ApiClient.ensureMocksLoaded();
    if (!validEmail(email)) throw Exception('Email tidak valid.');
    final e = email.trim().toLowerCase();
    await clearTokens();

    final sp = await SharedPreferences.getInstance();
    final expected = sp.getString('$_passKey:$e') ?? 'password123';
    if (password != expected) {
      throw Exception('Email atau kata sandi tidak cocok.');
    }

    final found = _findByEmail(e);
    if (found != null) {
      session.value = _applyOverride(found, sp);
    } else {
      final name = e.split('@')[0].replaceAll(RegExp(r'[._-]+'), ' ').trim();
      final u = UserMock(
        id: 'user-local-${DateTime.now().millisecondsSinceEpoch}',
        fullName: name.isEmpty ? 'Pembeli Baru' : name,
        email: e,
        role: 'buyer',
        hasStore: false,
        avatarUrl: '/images/avatars/avatar-student-m1.svg',
      );
      _extras.add(u);
      await sp.setString('$_passKey:$e', password);
      await _saveExtras(sp);
      session.value = u;
    }
    await _persist();
    await _loadSellerMode(session.value!.id);
    return session.value!;
  }

  /// Register mock: menolak email duplikat, simpan kata sandi dan extras JSON.
  Future<UserMock> register(String name, String email, [String password = 'password123']) async {
    await ApiClient.ensureMocksLoaded();
    if (name.trim().isEmpty) throw Exception('Nama lengkap wajib diisi.');
    if (!validEmail(email)) throw Exception('Email tidak valid.');
    if (password.length < 6) throw Exception('Kata sandi minimal 6 karakter.');

    final e = email.trim().toLowerCase();
    if (_findByEmail(e) != null) {
      throw Exception('Email sudah terdaftar dalam sistem.');
    }

    await clearTokens();

    final sp = await SharedPreferences.getInstance();
    final u = UserMock(
      id: 'user-local-${DateTime.now().millisecondsSinceEpoch}',
      fullName: name.trim(),
      email: e,
      role: 'buyer',
      hasStore: false,
      avatarUrl: '/images/avatars/avatar-student-m1.svg',
    );
    _extras.add(u);
    await sp.setString('$_passKey:$e', password);
    await _saveExtras(sp);

    session.value = u;
    await _persist();
    await _loadSellerMode(session.value!.id);
    return session.value!;
  }

  /// Switch peran demo antar akun preset (bukan dari input user).
  Future<UserMock> loginAs(String role) async {
    await ApiClient.ensureMocksLoaded();
    await clearTokens();
    final sp = await SharedPreferences.getInstance();
    final seeds = ApiClient.seedUsers;
    final base = seeds.firstWhere(
      (u) => u.role == role,
      orElse: () => seeds.isNotEmpty
          ? seeds[0]
          : const UserMock(
              id: 'user-buyer-1',
              fullName: 'Budi Pembeli',
              email: 'budi@kampus.ac.id',
              role: 'buyer',
              hasStore: false,
            ),
    );
    session.value = _applyOverride(base, sp);
    await _persist();
    await _loadSellerMode(session.value!.id);
    return session.value!;
  }

  Future<UserMock> updateProfile({String? fullName, String? phone, String? defaultLocation, String? avatarUrl}) async {
    final s = session.value;
    if (s == null) throw Exception('Belum login.');
    if (fullName != null && fullName.trim().isEmpty) throw Exception('Nama tidak boleh kosong.');
    session.value = s.copyWith(
      fullName: fullName ?? s.fullName,
      phone: phone ?? s.phone,
      defaultLocation: defaultLocation ?? s.defaultLocation,
      avatarUrl: avatarUrl ?? s.avatarUrl,
    );
    try {
      final sp = await SharedPreferences.getInstance();
      final ovData = {
        'fullName': session.value!.fullName,
        'phone': session.value!.phone ?? '',
        'defaultLocation': session.value!.defaultLocation ?? '',
        'avatarUrl': session.value!.avatarUrl ?? '',
        'hasStore': session.value!.hasStore,
        'storeId': session.value!.storeId ?? '',
        'role': session.value!.role,
      };
      await sp.setString('$_ovKey:${s.id}', jsonEncode(ovData));
    } catch (_) {}
    await _persist();
    return session.value!;
  }

  Future<void> logout() async {
    session.value = null;
    sellerMode.value = false;
    await clearTokens();
    await _persist();
  }

  /// Tandai sesi punya toko (dipanggil setelah createMyStore sukses).
  Future<UserMock> attachStore(String storeId) async {
    final s = session.value;
    if (s == null) throw Exception('Belum login.');
    final nextRole = s.role == 'admin' ? 'admin' : 'merchant';
    final updated = s.copyWith(hasStore: true, storeId: storeId, role: nextRole);
    session.value = updated;
    try {
      final sp = await SharedPreferences.getInstance();
      final ovData = {
        'fullName': updated.fullName,
        'phone': updated.phone ?? '',
        'defaultLocation': updated.defaultLocation ?? '',
        'avatarUrl': updated.avatarUrl ?? '',
        'hasStore': true,
        'storeId': storeId,
        'role': nextRole,
      };
      await sp.setString('$_ovKey:${s.id}', jsonEncode(ovData));

      final idx = _extras.indexWhere((u) => u.id == s.id);
      if (idx >= 0) {
        _extras[idx] = updated;
        await _saveExtras(sp);
      }
    } catch (_) {}
    await _persist();
    return session.value!;
  }
}
