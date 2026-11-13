import '../api/api_client.dart';
import '../../mocks/users_mock.dart';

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
ThreadRole getMyRoleInThread(
  ConversationMock conv,
  String meId,
  StoreMock? store,
) {
  if (meId.isEmpty) return ThreadRole.none;
  final isBuyer = conv.buyerId == meId;
  final isMerchant = store != null && store.ownerId == meId;
  if (isBuyer && isMerchant) return ThreadRole.both;
  if (isBuyer) return ThreadRole.asBuyer;
  if (isMerchant) return ThreadRole.asMerchant;
  return ThreadRole.none;
}

/// Menentukan judul, subjudul, dan lawan bicara berdasarkan peran:
/// - asBuyer: judul = Nama Toko, subjudul = Nama Penjual + pickup_location
/// - asMerchant: judul = Nama Pembeli, subjudul = Untuk toko: Nama Toko
/// Sisi merchant tidak boleh menampilkan toko sendiri sebagai lawan bicara.
ThreadContext resolveCounterpart(
  ConversationMock conv,
  String meId,
  StoreMock? store,
  Map<String, UserMock>? users, {
  ThreadRole? preferredRole,
}) {
  var role = getMyRoleInThread(conv, meId, store);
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
      subtitle: 'Untuk toko: $storeName',
      avatarText: (buyerName.trim().isNotEmpty ? buyerName.trim()[0] : 'P').toUpperCase(),
      avatarUrl: buyer?.avatarUrl,
      counterpartId: conv.buyerId,
      storeName: storeName,
      pickupLocation: pickup,
    );
  }

  // asBuyer or default
  final owner = store != null ? users?[store.ownerId] : null;
  final ownerName = owner?.fullName ?? 'Penjual';
  return ThreadContext(
    role: role,
    title: storeName,
    subtitle: '$ownerName · $pickup',
    avatarText: (storeName.trim().isNotEmpty ? storeName.trim()[0] : 'T').toUpperCase(),
    avatarUrl: null,
    counterpartId: store?.ownerId ?? conv.storeId,
    storeName: storeName,
    pickupLocation: pickup,
  );
}
