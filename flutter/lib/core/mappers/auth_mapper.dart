import '../models/app_models.dart';

/// Mapper payload user dari Better Auth (`/get-session`) & endpoint `/me`.
UserMock mapUserPayload(Map<String, dynamic> data, {String fallbackName = 'Civitas SOUQNA'}) {
  final userMap =
      data['user'] is Map<String, dynamic> ? data['user'] as Map<String, dynamic> : data;
  final profMap =
      data['profile'] is Map<String, dynamic> ? data['profile'] as Map<String, dynamic> : null;
  final storeMap =
      data['store'] is Map<String, dynamic> ? data['store'] as Map<String, dynamic> : null;

  final rolesRaw = (userMap['roles'] as List? ?? data['roles'] as List? ?? const []);
  final roles = rolesRaw.map((r) => r.toString().toUpperCase()).toList();
  final hasStore = (userMap['has_store'] ??
          userMap['hasStore'] ??
          data['has_store'] ??
          (storeMap?['status']?.toString().toUpperCase() == 'ACTIVE')) ==
      true;

  final role = roles.contains('ADMIN')
      ? 'admin'
      : (roles.contains('MERCHANT') || hasStore ? 'merchant' : 'buyer');

  final storeIdRaw = userMap['store_id'] ??
      userMap['storeId'] ??
      data['store_id'] ??
      storeMap?['id'];
  final phoneRaw = profMap?['phone'] ?? userMap['phone'] ?? data['phone'];
  final locRaw = profMap?['default_location'] ??
      profMap?['defaultLocation'] ??
      userMap['default_location'] ??
      data['default_location'];
  final avatarRaw = profMap?['avatar_url'] ??
      profMap?['avatarUrl'] ??
      userMap['avatar_url'] ??
      userMap['image'] ??
      data['avatar_url'];

  return UserMock(
    id: (userMap['id'] ?? data['id'] ?? '').toString(),
    fullName: (profMap?['full_name'] ??
            profMap?['fullName'] ??
            userMap['full_name'] ??
            userMap['name'] ??
            data['full_name'] ??
            fallbackName)
        .toString(),
    email: (userMap['email'] ?? data['email'] ?? '').toString().toLowerCase().trim(),
    role: role,
    hasStore: hasStore,
    storeId:
        storeIdRaw != null && storeIdRaw.toString().isNotEmpty ? storeIdRaw.toString() : null,
    phone: phoneRaw != null && phoneRaw.toString().isNotEmpty ? phoneRaw.toString() : null,
    defaultLocation:
        locRaw != null && locRaw.toString().isNotEmpty ? locRaw.toString() : null,
    avatarUrl:
        avatarRaw != null && avatarRaw.toString().isNotEmpty ? avatarRaw.toString() : null,
  );
}
