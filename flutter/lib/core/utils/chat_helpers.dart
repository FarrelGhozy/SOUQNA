import '../api/api_client.dart';

enum ThreadRole { asBuyer, asMerchant, both, none }

class ThreadContext {
  final ThreadRole role;
  final String title;
  final String subtitle;
  final String avatarText;
  final String? avatarUrl;
  final String counterpartId;
  final String storeName;
  final String pickupLocation;

  const ThreadContext({
    required this.role,
    required this.title,
    required this.subtitle,
    required this.avatarText,
    this.avatarUrl,
    required this.counterpartId,
    required this.storeName,
    required this.pickupLocation,
  });
}

/// Menentukan peran pengguna saat ini dalam thread obrolan.
/// Prioritas: flag server `isBuyerView`, `store.ownerId`, lalu `meStoreId`.
ThreadRole getMyRoleInThread(
  ConversationMock conv,
  String meId,
  StoreMock? store, {
  String? meStoreId,
}) {
  if (meId.isEmpty) return ThreadRole.none;
  final isBuyer = conv.buyerId == meId || conv.isBuyerView == true;
  final isMerchant = conv.isBuyerView == false ||
      (store != null && store.ownerId.isNotEmpty && store.ownerId == meId) ||
      (meStoreId != null && meStoreId.isNotEmpty && meStoreId == conv.storeId);
  if (isBuyer && isMerchant) return ThreadRole.both;
  if (isBuyer) return ThreadRole.asBuyer;
  if (isMerchant) return ThreadRole.asMerchant;
  return ThreadRole.none;
}

/// Menentukan judul, subjudul, dan lawan bicara berdasarkan peran:
/// - asBuyer: judul = Nama Toko, subjudul = Nama Penjual + pickup_location
/// - asMerchant: judul = Nama Pembeli, subjudul = Pembeli · Untuk toko: Nama Toko
/// Sisi merchant tidak boleh menampilkan toko sendiri sebagai lawan bicara.
ThreadContext resolveCounterpart(
  ConversationMock conv,
  String meId,
  StoreMock? store,
  Map<String, UserMock>? users, {
  ThreadRole? preferredRole,
  String? meStoreId,
}) {
  var role = getMyRoleInThread(conv, meId, store, meStoreId: meStoreId);
  if (role == ThreadRole.both && preferredRole != null) {
    role = preferredRole;
  }
  final storeName = store?.name ?? conv.storeId;
  final pickup = store?.pickupLocation ?? 'Kampus UNIDA';

  if (role == ThreadRole.asMerchant) {
    final buyer = users?[conv.buyerId];
    final buyerName = buyer?.fullName ?? 'Civitas Pembeli';
    return ThreadContext(
      role: role,
      title: buyerName,
      subtitle: 'Pembeli · Untuk toko: $storeName',
      avatarText: (buyerName.trim().isNotEmpty ? buyerName.trim()[0] : 'P').toUpperCase(),
      avatarUrl: buyer?.avatarUrl,
      counterpartId: conv.buyerId,
      storeName: storeName,
      pickupLocation: pickup,
    );
  }

  // asBuyer or default
  final owner = (store != null && users != null) ? users[store.ownerId] : null;
  final ownerName = owner?.fullName ?? 'Penjual';
  return ThreadContext(
    role: role,
    title: storeName,
    subtitle: '$ownerName · $pickup',
    avatarText: (storeName.trim().isNotEmpty ? storeName.trim()[0] : 'T').toUpperCase(),
    avatarUrl: store?.logoUrl,
    counterpartId: (store != null && store.ownerId.isNotEmpty && store.ownerId != meId)
        ? store.ownerId
        : conv.storeId,
    storeName: storeName,
    pickupLocation: pickup,
  );
}
