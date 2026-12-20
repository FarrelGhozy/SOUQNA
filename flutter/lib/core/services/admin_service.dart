import '../auth/mock_auth.dart';
import '../config/app_config.dart';
import '../mocks/mock_store.dart';
import '../models/app_models.dart';
import '../network/api_exception.dart';
import '../network/dio_client.dart';

class AdminService {
  AdminService({DioClient? client, MockStore? store})
      : _client = client ?? DioClient.instance,
        _mock = store ?? MockStore.instance;

  final DioClient _client;
  final MockStore _mock;

  Future<List<StoreMock>> getAdminStores() async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/admin/stores');
        final list = res.data?['data'] as List? ?? const [];
        return list.whereType<Map<String, dynamic>>().map(StoreMock.fromJson).toList();
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat daftar toko admin.');
      }
    }
    await _mock.ensureLoaded();
    final me = MockAuth.instance.session.value;
    if (me?.role != 'admin') throw const ApiException('Hanya admin.');
    await _mock.delay(35);
    return _mock.allStores();
  }

  Future<StoreMock> setStoreStatusAdmin(String storeId, String status) async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.patch<Map<String, dynamic>>(
          '/admin/stores/$storeId/status',
          data: <String, dynamic>{'status': status.toUpperCase()},
        );
        return StoreMock.fromJson(res.data?['data'] as Map<String, dynamic>? ?? const {});
      } catch (e) {
        throw ApiException.from(e, 'Gagal mengubah status toko.');
      }
    }
    await _mock.ensureLoaded();
    final me = MockAuth.instance.session.value;
    if (me?.role != 'admin') throw const ApiException('Hanya admin.');
    await _mock.delay(40);
    final s = _mock.allStores().where((x) => x.id == storeId).firstOrNull;
    if (s == null) throw const ApiException('Toko tidak ditemukan.');
    final updated = s.copyWith(status: status.toLowerCase());
    _mock.storeOv[storeId] = updated;
    await _mock.saveStoreOverrides();
    return updated;
  }

  Future<Map<String, dynamic>> deleteAdminUser(String userId) async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.delete<Map<String, dynamic>>('/admin/users/$userId');
        return <String, dynamic>{
          'ok': true,
          'message': res.data?['message'] ?? 'Pengguna berhasil dihapus.',
        };
      } catch (e) {
        throw ApiException.from(e, 'Gagal menghapus pengguna.');
      }
    }
    final me = MockAuth.instance.session.value;
    if (me?.role != 'admin') throw const ApiException('Hanya admin.');
    await _mock.delay(40);
    if (userId == 'user-admin-1') {
      throw const ApiException('Akun admin tidak dapat dihapus.');
    }
    return <String, dynamic>{
      'ok': true,
      'message': 'Akun berhasil dinonaktifkan dan dianonimisasi.',
    };
  }
}
