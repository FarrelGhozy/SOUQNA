import 'dart:async';
import '../config/app_config.dart';
import '../mappers/order_mapper.dart';
import '../mocks/mock_store.dart';
import '../models/app_models.dart';
import '../network/api_exception.dart';
import '../network/dio_client.dart';
import '../network/token_storage.dart';
import 'catalog_service.dart';

typedef ChatOverview = ({
  List<ConversationMock> conversations,
  Map<String, StoreMock> stores,
  Map<String, UserMock> users,
  Map<String, MessageMock> lastMessages,
  Map<String, int> unreadCounts,
  int totalUnread,
});

class SocialService {
  SocialService({
    DioClient? client,
    MockStore? store,
    CatalogService? catalogService,
  })  : _client = client ?? DioClient.instance,
        _mock = store ?? MockStore.instance,
        _catalog = catalogService ?? CatalogService(client: client, store: store);

  final DioClient _client;
  final MockStore _mock;
  final CatalogService _catalog;

  // --- Wishlist ---
  Future<List<ProductMock>> getWishlist(String userId) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) return const [];
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/wishlist');
        final items = (res.data?['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        return items
            .map((w) => w['product'])
            .whereType<Map<String, dynamic>>()
            .map(ProductMock.fromJson)
            .toList();
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat wishlist.');
      }
    }
    await _mock.ensureLoaded();
    await _mock.delay(30);
    final ids = _mock.wishlist[userId] ?? const <String>{};
    return _mock.allProducts().where((p) => ids.contains(p.id)).toList();
  }

  Future<bool> isWishlisted(String userId, String productId) async {
    if (userId.isEmpty) return false;
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) return false;
      try {
        final list = await getWishlist(userId);
        return list.any((p) => p.id == productId);
      } catch (_) {
        return false;
      }
    }
    await _mock.ensureLoaded();
    return _mock.wishlist[userId]?.contains(productId) ?? false;
  }

  Future<void> addToWishlist(String userId, String productId) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) {
        throw const ApiException('Wajib login untuk menyimpan wishlist.');
      }
      try {
        await _client.dio.post<Map<String, dynamic>>('/wishlist/$productId');
        return;
      } catch (e) {
        throw ApiException.from(e, 'Gagal menambahkan wishlist.');
      }
    }
    await _mock.ensureLoaded();
    await _mock.delay(30);
    if (userId.isEmpty) throw const ApiException('Wajib login untuk menyimpan wishlist.');
    final p = _mock.allProducts().where((e) => e.id == productId).firstOrNull;
    if (p == null) throw const ApiException('Produk tidak ditemukan.');
    final st = _mock.allStores().where((e) => e.id == p.storeId).firstOrNull;
    if (p.status != 'published' || st == null || st.status != 'active') {
      throw const ApiException('Produk tidak tersedia untuk wishlist.');
    }
    final set = _mock.wishlist.putIfAbsent(userId, () => <String>{});
    if (!set.add(productId)) throw const ApiException('Sudah ada di wishlist.');
    await _mock.saveWishlist();
  }

  Future<void> removeFromWishlist(String userId, String productId) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) throw const ApiException('Wajib login.');
      try {
        await _client.dio.delete<Map<String, dynamic>>('/wishlist/$productId');
        return;
      } catch (e) {
        throw ApiException.from(e, 'Gagal menghapus wishlist.');
      }
    }
    await _mock.ensureLoaded();
    await _mock.delay(30);
    if (userId.isEmpty) throw const ApiException('Wajib login.');
    _mock.wishlist[userId]?.remove(productId);
    await _mock.saveWishlist();
  }

  // --- Reviews ---
  Future<List<ReviewMock>> getReviews(String productId) async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/products/$productId/reviews');
        final items = (res.data?['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        return items
            .map(
              (r) => ReviewMock(
                id: (r['id'] ?? '').toString(),
                orderItemId: (r['order_item_id'] ?? '').toString(),
                productId: productId,
                buyerId: (r['buyer_id'] ?? '').toString(),
                rating: r['rating'] is num ? (r['rating'] as num).toInt() : 5,
                text: (r['review_text'] ?? '').toString(),
                createdAt: (r['created_at'] ?? DateTime.now().toIso8601String()).toString(),
              ),
            )
            .toList();
      } catch (_) {
        return const [];
      }
    }
    await _mock.ensureLoaded();
    await _mock.delay(30);
    final list = _mock.reviews.where((r) => r.productId == productId).toList();
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  Future<ReviewMock?> getReviewForItem(String orderItemId) async {
    if (!AppConfig.useMock) return orderItemReviewCache[orderItemId];
    await _mock.ensureLoaded();
    return _mock.reviews.where((r) => r.orderItemId == orderItemId).firstOrNull;
  }

  Future<ReviewMock> createReview({
    required String buyerId,
    required String orderItemId,
    required int rating,
    String text = '',
  }) async {
    if (rating < 1 || rating > 5) throw const ApiException('Rating harus antara 1 sampai 5.');
    if (text.trim().length > 500) throw const ApiException('Ulasan maksimal 500 karakter.');

    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) {
        throw const ApiException('Wajib login untuk memberi ulasan.');
      }
      try {
        final res = await _client.dio.post<Map<String, dynamic>>(
          '/order-items/$orderItemId/review',
          data: <String, dynamic>{
            'rating': rating,
            if (text.trim().isNotEmpty) 'review_text': text.trim(),
          },
        );
        final r = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        final review = ReviewMock(
          id: (r['id'] ?? '').toString(),
          orderItemId: orderItemId,
          productId: '',
          buyerId: buyerId,
          rating: r['rating'] is num ? (r['rating'] as num).toInt() : rating,
          text: (r['review_text'] ?? text.trim()).toString(),
          createdAt: DateTime.now().toIso8601String(),
        );
        orderItemReviewCache[orderItemId] = review;
        return review;
      } catch (e) {
        throw ApiException.from(e, 'Gagal mengirim ulasan.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(40);
    if (buyerId.isEmpty) throw const ApiException('Wajib login untuk memberi ulasan.');
    OrderMock? owner;
    OrderItemMock? item;
    for (final o in _mock.orders) {
      for (final it in o.items) {
        if (it.id == orderItemId) {
          owner = o;
          item = it;
        }
      }
    }
    if (owner == null || item == null) {
      throw const ApiException('Item pesanan tidak ditemukan.');
    }
    if (owner.buyerId != buyerId) {
      throw const ApiException('Hanya item milikmu yang bisa diulas.');
    }
    if (owner.status != 'completed') {
      throw const ApiException('Ulasan hanya untuk pesanan yang sudah selesai.');
    }
    if (_mock.reviews.any((r) => r.orderItemId == orderItemId)) {
      throw const ApiException('Sudah memberi ulasan untuk item ini.');
    }

    final r = ReviewMock(
      id: 'r-${DateTime.now().millisecondsSinceEpoch}',
      orderItemId: orderItemId,
      productId: item.productId,
      buyerId: buyerId,
      rating: rating,
      text: text.trim(),
      createdAt: DateTime.now().toIso8601String(),
    );
    _mock.reviews.add(r);
    return r;
  }

  // --- Chat ---
  bool _isParticipant(ConversationMock c, String userId, Set<String> storeIds) =>
      c.buyerId == userId || storeIds.contains(c.storeId);

  Future<List<ConversationMock>> getConversations(String userId, Set<String> storeIds) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) {
        throw const ApiException('Wajib login untuk membuka chat.');
      }
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/conversations');
        final items = (res.data?['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        return items.map((c) {
          final buyer = c['buyer'] is Map ? c['buyer'] as Map<String, dynamic> : const <String, dynamic>{};
          final store = c['store'] is Map ? c['store'] as Map<String, dynamic> : const <String, dynamic>{};
          return ConversationMock(
            id: (c['id'] ?? '').toString(),
            buyerId: (buyer['id'] ?? c['buyer_id'] ?? '').toString(),
            storeId: (store['id'] ?? c['store_id'] ?? '').toString(),
            createdAt: (c['updated_at'] ?? c['created_at'] ?? DateTime.now().toIso8601String())
                .toString(),
          );
        }).toList();
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat obrolan.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(30);
    if (userId.isEmpty) throw const ApiException('Wajib login untuk membuka chat.');
    return _mock.convs.where((c) => _isParticipant(c, userId, storeIds)).toList();
  }

  Future<ConversationMock> getOrCreateConversation(String buyerId, String storeId) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) throw const ApiException('Wajib login untuk chat.');
      try {
        final res = await _client.dio.post<Map<String, dynamic>>(
          '/conversations',
          data: <String, dynamic>{'store_id': storeId},
        );
        final c = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        final st = c['store'] is Map ? c['store'] as Map<String, dynamic> : const <String, dynamic>{};
        return ConversationMock(
          id: (c['id'] ?? '').toString(),
          buyerId: buyerId,
          storeId: (st['id'] ?? storeId).toString(),
          createdAt: DateTime.now().toIso8601String(),
        );
      } catch (e) {
        throw ApiException.from(e, 'Gagal membuka ruang obrolan.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(35);
    if (buyerId.isEmpty) throw const ApiException('Wajib login untuk chat.');
    final targetStore = _mock.allStores().where((s) => s.id == storeId).firstOrNull;
    if (targetStore == null) throw const ApiException('Toko tidak ditemukan.');
    if (targetStore.ownerId == buyerId) {
      throw const ApiException('Tidak bisa chat toko sendiri.');
    }
    final existing =
        _mock.convs.where((c) => c.buyerId == buyerId && c.storeId == storeId).firstOrNull;
    if (existing != null) return existing;

    final c = ConversationMock(
      id: 'conv-${DateTime.now().millisecondsSinceEpoch}',
      buyerId: buyerId,
      storeId: storeId,
      createdAt: DateTime.now().toIso8601String(),
    );
    _mock.convs.add(c);
    return c;
  }

  Future<ConversationMock> getOrCreateConversationForOrder(
    String storeId,
    String buyerId,
    String callerId,
  ) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) throw const ApiException('Wajib login untuk chat.');
      try {
        final res = await _client.dio.post<Map<String, dynamic>>(
          '/conversations',
          data: <String, dynamic>{
            'store_id': storeId,
            'buyer_id': buyerId,
          },
        );
        final c = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        final st = c['store'] is Map ? c['store'] as Map<String, dynamic> : const <String, dynamic>{};
        return ConversationMock(
          id: (c['id'] ?? '').toString(),
          buyerId: buyerId,
          storeId: (st['id'] ?? storeId).toString(),
          createdAt: DateTime.now().toIso8601String(),
        );
      } catch (e) {
        throw ApiException.from(e, 'Gagal membuka obrolan pesanan.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(35);
    if (callerId.isEmpty) throw const ApiException('Wajib login untuk chat.');
    final targetStore = _mock.allStores().where((s) => s.id == storeId).firstOrNull;
    if (targetStore == null) throw const ApiException('Toko tidak ditemukan.');
    if (targetStore.ownerId == buyerId) {
      throw const ApiException('Tidak bisa chat toko sendiri.');
    }
    if (callerId != buyerId && callerId != targetStore.ownerId) {
      throw const ApiException('Bukan peserta pesanan ini.');
    }
    final existing =
        _mock.convs.where((c) => c.buyerId == buyerId && c.storeId == storeId).firstOrNull;
    if (existing != null) return existing;

    final c = ConversationMock(
      id: 'conv-${DateTime.now().millisecondsSinceEpoch}',
      buyerId: buyerId,
      storeId: storeId,
      createdAt: DateTime.now().toIso8601String(),
    );
    _mock.convs.add(c);
    return c;
  }

  Future<({List<MessageMock> messages, int hidden})> getMessages(
    String convId,
    String userId,
    Set<String> storeIds,
  ) async {
    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) throw const ApiException('Wajib login.');
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/conversations/$convId/messages');
        final items = (res.data?['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final msgs = items
            .map(
              (m) => MessageMock(
                id: (m['id'] ?? '').toString(),
                conversationId: convId,
                senderId: (m['sender_id'] ?? '').toString(),
                body: (m['body'] ?? '').toString(),
                createdAt: (m['created_at'] ?? DateTime.now().toIso8601String()).toString(),
              ),
            )
            .toList();
        return (messages: msgs, hidden: 0);
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat pesan.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(30);
    if (userId.isEmpty) throw const ApiException('Wajib login.');
    final conv = _mock.convs.where((c) => c.id == convId).firstOrNull;
    if (conv == null) throw const ApiException('Thread tidak ditemukan.');
    if (!_isParticipant(conv, userId, storeIds)) {
      throw const ApiException('Bukan peserta thread ini.');
    }
    final cutoff = DateTime.now().subtract(const Duration(days: 7));
    final all = _mock.msgs.where((m) => m.conversationId == convId).toList()
      ..sort((a, b) => a.createdAt.compareTo(b.createdAt));
    final visible = all.where((m) {
      final dt = DateTime.tryParse(m.createdAt);
      return dt != null && dt.isAfter(cutoff);
    }).toList();
    return (messages: visible, hidden: all.length - visible.length);
  }

  Future<MessageMock> sendMessage(
    String convId,
    String senderId,
    Set<String> storeIds,
    String body,
  ) async {
    final text = body.trim();
    if (text.isEmpty) throw const ApiException('Pesan tidak boleh kosong.');
    if (text.length > 2000) throw const ApiException('Pesan maksimal 2000 karakter.');

    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) throw const ApiException('Wajib login.');
      try {
        final res = await _client.dio.post<Map<String, dynamic>>(
          '/conversations/$convId/messages',
          data: <String, dynamic>{'body': text},
        );
        final m = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        return MessageMock(
          id: (m['id'] ?? '').toString(),
          conversationId: convId,
          senderId: (m['sender_id'] ?? senderId).toString(),
          body: (m['body'] ?? text).toString(),
          createdAt: (m['created_at'] ?? DateTime.now().toIso8601String()).toString(),
        );
      } catch (e) {
        throw ApiException.from(e, 'Gagal mengirim pesan.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(35);
    if (senderId.isEmpty) throw const ApiException('Wajib login.');
    final conv = _mock.convs.where((c) => c.id == convId).firstOrNull;
    if (conv == null) throw const ApiException('Thread tidak ditemukan.');
    if (!_isParticipant(conv, senderId, storeIds)) {
      throw const ApiException('Bukan peserta thread ini.');
    }
    final m = MessageMock(
      id: 'm-${DateTime.now().millisecondsSinceEpoch}',
      conversationId: convId,
      senderId: senderId,
      body: text,
      createdAt: DateTime.now().toIso8601String(),
    );
    _mock.msgs.add(m);
    return m;
  }

  void markConversationAsRead(String convId, String userId) {
    if (userId.isEmpty) return;
    if (!AppConfig.useMock && TokenStorage.instance.hasToken) {
      unawaited(
        _client.dio.post<Map<String, dynamic>>('/conversations/$convId/read').then(
          (_) {},
          onError: (_) {},
        ),
      );
      return;
    }
    _mock.lastReadMap['$convId:$userId'] = DateTime.now();
  }

  Future<ChatOverview> getChatOverview(String userId, Set<String> storeIds) async {
    const empty = (
      conversations: <ConversationMock>[],
      stores: <String, StoreMock>{},
      users: <String, UserMock>{},
      lastMessages: <String, MessageMock>{},
      unreadCounts: <String, int>{},
      totalUnread: 0,
    );

    if (userId.isEmpty) return empty;

    if (!AppConfig.useMock) {
      if (!TokenStorage.instance.hasToken) return empty;
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/conversations');
        final items = (res.data?['data'] as List? ?? const []).whereType<Map<String, dynamic>>();
        final publicStores = await _catalog.getStores().catchError((_) => <StoreMock>[]);
        final publicStoreById = {for (final s in publicStores) s.id: s};

        final convs = <ConversationMock>[];
        final storesMap = <String, StoreMock>{};
        final usersMap = <String, UserMock>{};
        final lastMsgMap = <String, MessageMock>{};
        final unreadMap = <String, int>{};
        var totalUnread = 0;

        for (final c in items) {
          final cid = (c['id'] ?? '').toString();
          final buyerRaw = c['buyer'] is Map<String, dynamic>
              ? c['buyer'] as Map<String, dynamic>
              : const <String, dynamic>{};
          final storeRaw = c['store'] is Map<String, dynamic>
              ? c['store'] as Map<String, dynamic>
              : const <String, dynamic>{};
          final buyerId = (buyerRaw['id'] ?? c['buyer_id'] ?? '').toString();
          final storeId = (storeRaw['id'] ?? c['store_id'] ?? '').toString();
          final isBuyerViewRaw = c['is_buyer_view'];
          final isBuyerView = isBuyerViewRaw is bool ? isBuyerViewRaw : true;

          convs.add(
            ConversationMock(
              id: cid,
              buyerId: buyerId,
              storeId: storeId,
              createdAt: (c['updated_at'] ?? DateTime.now().toIso8601String()).toString(),
              isBuyerView: isBuyerViewRaw is bool ? isBuyerViewRaw : null,
            ),
          );

          final pubStore = publicStoreById[storeId];
          final rawOwnerId = (storeRaw['owner_id'] ?? '').toString();
          final resolvedOwnerId = rawOwnerId.isNotEmpty
              ? rawOwnerId
              : (isBuyerView ? (pubStore?.ownerId ?? '') : userId);
          storesMap[storeId] = StoreMock(
            id: storeId,
            name: (storeRaw['name'] ?? pubStore?.name ?? 'Toko').toString(),
            description: pubStore?.description ?? '',
            pickupLocation: (storeRaw['pickup_location'] ?? pubStore?.pickupLocation ?? 'Kampus UNIDA')
                .toString(),
            deliveryAvailable: pubStore?.deliveryAvailable ?? false,
            deliveryFee: pubStore?.deliveryFee ?? 0,
            status: pubStore?.status ?? 'active',
            ownerId: resolvedOwnerId,
          );

          final ownerName = (storeRaw['owner_name'] ?? '').toString();
          if (resolvedOwnerId.isNotEmpty && ownerName.isNotEmpty) {
            usersMap[resolvedOwnerId] = UserMock(
              id: resolvedOwnerId,
              fullName: ownerName,
              email: '',
              role: 'merchant',
              hasStore: true,
              storeId: storeId,
              avatarUrl: storeRaw['owner_avatar_url']?.toString(),
            );
          }

          if (buyerId.isNotEmpty) {
            usersMap[buyerId] = UserMock(
              id: buyerId,
              fullName: (buyerRaw['full_name'] ?? 'Civitas UNIDA').toString(),
              email: '',
              role: 'buyer',
              hasStore: false,
              avatarUrl: buyerRaw['avatar_url']?.toString(),
            );
          }

          final lm = c['latest_message'];
          if (lm is Map<String, dynamic> && (lm['body'] ?? '').toString().isNotEmpty) {
            lastMsgMap[cid] = MessageMock(
              id: (lm['id'] ?? cid).toString(),
              conversationId: cid,
              senderId: (lm['sender_id'] ?? '').toString(),
              body: (lm['body'] ?? '').toString(),
              createdAt:
                  (lm['created_at'] ?? c['updated_at'] ?? DateTime.now().toIso8601String())
                      .toString(),
            );
          }

          final unread = c['unread_count'] is num ? (c['unread_count'] as num).toInt() : 0;
          unreadMap[cid] = unread;
          totalUnread += unread;
        }

        return (
          conversations: convs,
          stores: storesMap,
          users: usersMap,
          lastMessages: lastMsgMap,
          unreadCounts: unreadMap,
          totalUnread: totalUnread,
        );
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat ringkasan obrolan.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(30);
    final convs = await getConversations(userId, storeIds);
    final storesMap = <String, StoreMock>{};
    final usersMap = <String, UserMock>{for (final u in _mock.usersSeed) u.id: u};
    final lastMsgMap = <String, MessageMock>{};
    final unreadMap = <String, int>{};
    var totalUnread = 0;

    final allStoresList = _mock.allStores();
    final cutoff = DateTime.now().subtract(const Duration(days: 7));

    for (final c in convs) {
      final st = allStoresList.where((s) => s.id == c.storeId).firstOrNull;
      if (st != null) storesMap[c.storeId] = st;

      final msgs = _mock.msgs
          .where((m) {
            if (m.conversationId != c.id) return false;
            final dt = DateTime.tryParse(m.createdAt);
            return dt != null && dt.isAfter(cutoff);
          })
          .toList()
        ..sort((a, b) => a.createdAt.compareTo(b.createdAt));

      if (msgs.isNotEmpty) lastMsgMap[c.id] = msgs.last;

      final lastRead =
          _mock.lastReadMap['${c.id}:$userId'] ?? DateTime.fromMillisecondsSinceEpoch(0);
      final unread = msgs.where((m) {
        if (m.senderId == userId) return false;
        final dt = DateTime.tryParse(m.createdAt);
        return dt != null && dt.isAfter(lastRead);
      }).length;

      unreadMap[c.id] = unread;
      totalUnread += unread;
    }

    return (
      conversations: convs,
      stores: storesMap,
      users: usersMap,
      lastMessages: lastMsgMap,
      unreadCounts: unreadMap,
      totalUnread: totalUnread,
    );
  }
}
