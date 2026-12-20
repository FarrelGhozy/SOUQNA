import 'package:dio/dio.dart';
import '../auth/mock_auth.dart';
import '../config/app_config.dart';
import '../mappers/order_mapper.dart';
import '../mocks/mock_store.dart';
import '../models/app_models.dart';
import '../network/api_exception.dart';
import '../network/dio_client.dart';
import '../network/token_storage.dart';

class OrdersService {
  OrdersService({DioClient? client, MockStore? store})
      : _client = client ?? DioClient.instance,
        _mock = store ?? MockStore.instance;

  final DioClient _client;
  final MockStore _mock;

  Future<List<OrderMock>> getOrders({String? buyerId}) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) return const [];
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/orders');
        final items = (res.data?['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final fallbackBuyer = buyerId ?? MockAuth.instance.session.value?.id ?? '';
        return items
            .map((o) => mapOrderFromBackend(<String, dynamic>{'buyer_id': fallbackBuyer, ...o}))
            .toList();
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat pesanan.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(40);
    var list = _mock.orders.toList();
    final targetBuyer = buyerId ?? MockAuth.instance.session.value?.id;
    if (targetBuyer != null && targetBuyer.isNotEmpty) {
      list = list.where((o) => o.buyerId == targetBuyer).toList();
    }
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  Future<List<OrderMock>> getMerchantOrders(String ownerId) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) return const [];
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/merchant/orders');
        final items = (res.data?['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final sid = MockAuth.instance.session.value?.storeId ?? '';
        return items
            .map((o) => mapOrderFromBackend(
                  <String, dynamic>{'store_id': sid, 'store_name': 'Pesanan Toko', ...o},
                ))
            .toList();
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat pesanan toko.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(40);
    final mine = _mock.allStores().where((s) => s.ownerId == ownerId).map((s) => s.id).toSet();
    final list = _mock.orders.where((o) => mine.contains(o.storeId)).toList();
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  Future<OrderMock?> getOrder(String id) async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/orders/$id');
        final data = res.data?['data'];
        if (data is! Map<String, dynamic>) return null;
        return mapOrderFromBackend(data);
      } on DioException catch (e) {
        if (e.response?.statusCode == 404) return null;
        throw ApiException.from(e, 'Gagal memuat detail pesanan.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(35);
    final user = MockAuth.instance.session.value;
    if (user == null) throw const ApiException('Wajib login untuk melihat pesanan.');
    final found = _mock.orders.where((o) => o.id == id).firstOrNull;
    if (found == null) return null;
    final store = _mock.allStores().where((s) => s.id == found.storeId).firstOrNull;
    final isAllowed = user.role == 'admin' || found.buyerId == user.id || store?.ownerId == user.id;
    if (!isAllowed) throw const ApiException('Anda tidak berwenang mengakses pesanan ini.');
    return found;
  }

  /// Transisi legal saja; [isMerchant] = pemilik toko, selain itu pembeli pemilik.
  Future<OrderMock> transitionOrder(String id, String action, {required bool isMerchant}) async {
    if (!AppConfig.useMock) {
      try {
        switch (action) {
          case 'cancel':
            await _client.dio.post<Map<String, dynamic>>('/orders/$id/cancel');
          case 'received':
            await _client.dio.post<Map<String, dynamic>>('/orders/$id/confirm-received');
          case 'accept':
            await _client.dio.post<Map<String, dynamic>>('/merchant/orders/$id/accept');
          case 'reject':
            await _client.dio.post<Map<String, dynamic>>('/merchant/orders/$id/reject');
          case 'ready':
            await _client.dio.post<Map<String, dynamic>>('/merchant/orders/$id/ready-for-pickup');
          case 'out':
            await _client.dio.post<Map<String, dynamic>>('/merchant/orders/$id/out-for-delivery');
          case 'paid':
            await _client.dio.post<Map<String, dynamic>>('/merchant/orders/$id/mark-paid');
          default:
            throw const ApiException('Aksi tidak dikenal.');
        }
        final updated = await getOrder(id);
        if (updated == null) throw const ApiException('Pesanan tidak ditemukan.');
        return updated;
      } catch (e) {
        throw ApiException.from(e, 'Gagal memperbarui status pesanan.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(45);
    final o = _mock.orders.where((x) => x.id == id).firstOrNull;
    if (o == null) throw const ApiException('Pesanan tidak ditemukan.');
    final from = o.status;
    final nowIso = DateTime.now().toUtc().toIso8601String();

    void needBuyer() {
      if (isMerchant) throw const ApiException('Hanya pembeli pemilik pesanan.');
    }

    void needMerchant() {
      if (!isMerchant) throw const ApiException('Hanya merchant pemilik toko.');
    }

    String? note;
    switch (action) {
      case 'cancel':
        needBuyer();
        if (from != 'pending_merchant_confirmation') {
          throw const ApiException('Batal hanya saat menunggu konfirmasi merchant.');
        }
        o.status = 'cancelled';
        note = 'Dibatalkan pembeli';
      case 'accept':
        needMerchant();
        if (from != 'pending_merchant_confirmation') {
          throw const ApiException('Terima hanya saat menunggu konfirmasi.');
        }
        o.status = 'accepted';
        note = 'Pesanan diterima toko';
      case 'reject':
        needMerchant();
        if (from != 'pending_merchant_confirmation') {
          throw const ApiException('Tolak hanya saat menunggu konfirmasi.');
        }
        o.status = 'rejected';
        note = 'Pesanan ditolak toko';
      case 'ready':
        needMerchant();
        if (from != 'accepted') {
          throw const ApiException('Siap diambil hanya dari status diterima merchant.');
        }
        if (o.method != FulfillmentMethod.pickup) {
          throw const ApiException('Pesanan antar memakai aksi mulai pengantaran.');
        }
        o.status = 'ready_for_pickup';
        note = 'Siap diambil di gerai';
      case 'out':
        needMerchant();
        if (from != 'accepted') {
          throw const ApiException('Antar hanya dari status diterima merchant.');
        }
        if (o.method != FulfillmentMethod.merchantDelivery) {
          throw const ApiException('Pesanan ambil sendiri memakai aksi siap diambil.');
        }
        o.status = 'out_for_delivery';
        note = 'Sedang diantar ke titik temu';
      case 'received':
        needBuyer();
        if (from != 'ready_for_pickup' && from != 'out_for_delivery') {
          throw const ApiException('Konfirmasi terima hanya setelah barang siap/diantar.');
        }
        o.status = o.paymentStatus == 'paid' ? 'completed' : 'received_by_buyer';
        note = 'Diterima pembeli';
      case 'paid':
        needMerchant();
        if (o.paymentStatus == 'paid') throw const ApiException('Sudah lunas.');
        if (from == 'completed' || from == 'rejected' || from == 'cancelled') {
          throw const ApiException('Pesanan sudah final.');
        }
        o.paymentStatus = 'paid';
        if (from == 'received_by_buyer') {
          o.status = 'completed';
          note = 'Pembayaran tunai COD diterima (lunas)';
        }
      default:
        throw const ApiException('Aksi tidak dikenal.');
    }

    if (o.status != from) {
      o.history.add(HistoryMock(from, o.status, note, nowIso));
    }
    return o;
  }
}
