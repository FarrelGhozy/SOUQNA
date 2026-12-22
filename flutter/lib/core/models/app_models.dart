/// Model data SOUQNA (sinkron dengan skema snake_case JSON & REST API).
class Category {
  final String id;
  final String name;
  final String slug;
  final String description;
  final bool isActive;

  const Category(
    this.id,
    this.name,
    this.slug, {
    this.description = '',
    this.isActive = true,
  });

  factory Category.fromJson(Map<String, dynamic> json) => Category(
        (json['id'] ?? '').toString(),
        (json['name'] ?? '').toString(),
        (json['slug'] ?? '').toString(),
        description: (json['description'] ?? '').toString(),
        isActive: (json['is_active'] ?? json['isActive'] ?? true) == true,
      );
}

class StoreMock {
  final String id;
  final String name;
  final String description;
  final String pickupLocation;
  final bool deliveryAvailable;
  final int deliveryFee;
  final String status;
  final String ownerId;
  final String? logoUrl;

  const StoreMock({
    required this.id,
    required this.name,
    required this.description,
    required this.pickupLocation,
    required this.deliveryAvailable,
    required this.deliveryFee,
    required this.status,
    required this.ownerId,
    this.logoUrl,
  });

  factory StoreMock.fromJson(Map<String, dynamic> json) {
    final rawFee = json['delivery_fee'] ?? json['deliveryFee'] ?? 0;
    final rawLogo = (json['logo_url'] ?? json['logoUrl'] ?? '').toString();
    return StoreMock(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      pickupLocation: (json['pickup_location'] ?? json['pickupLocation'] ?? '').toString(),
      deliveryAvailable: (json['delivery_available'] ?? json['deliveryAvailable'] ?? false) == true,
      deliveryFee: rawFee is num ? rawFee.toInt() : int.tryParse(rawFee.toString()) ?? 0,
      status: (json['status'] ?? 'active').toString().toLowerCase(),
      ownerId: (json['owner_id'] ?? json['ownerId'] ?? '').toString(),
      logoUrl: rawLogo.isNotEmpty ? rawLogo : null,
    );
  }

  StoreMock copyWith({
    String? id,
    String? name,
    String? description,
    String? pickupLocation,
    bool? deliveryAvailable,
    int? deliveryFee,
    String? status,
    String? ownerId,
    String? logoUrl,
    bool clearLogo = false,
  }) =>
      StoreMock(
        id: id ?? this.id,
        name: name ?? this.name,
        description: description ?? this.description,
        pickupLocation: pickupLocation ?? this.pickupLocation,
        deliveryAvailable: deliveryAvailable ?? this.deliveryAvailable,
        deliveryFee: deliveryFee ?? this.deliveryFee,
        status: status ?? this.status,
        ownerId: ownerId ?? this.ownerId,
        logoUrl: clearLogo ? null : (logoUrl ?? this.logoUrl),
      );
}

class VariantMock {
  final String id;
  final String label;
  final int price;
  final int stock;
  final bool isActive;

  const VariantMock(this.id, this.label, this.price, this.stock, [this.isActive = true]);

  factory VariantMock.fromJson(Map<String, dynamic> json) {
    final rawPrice = json['price'] ?? 0;
    final rawStock = json['stock_quantity'] ?? json['stockQuantity'] ?? json['stock'] ?? 0;
    return VariantMock(
      (json['id'] ?? '').toString(),
      (json['label'] ?? json['name'] ?? 'Standar').toString(),
      rawPrice is num ? rawPrice.toInt() : int.tryParse(rawPrice.toString()) ?? 0,
      rawStock is num ? rawStock.toInt() : int.tryParse(rawStock.toString()) ?? 0,
      (json['is_active'] ?? json['isActive'] ?? true) == true,
    );
  }

  VariantMock copyWith({
    String? id,
    String? label,
    int? price,
    int? stock,
    bool? isActive,
  }) =>
      VariantMock(
        id ?? this.id,
        label ?? this.label,
        price ?? this.price,
        stock ?? this.stock,
        isActive ?? this.isActive,
      );
}

class ProductMock {
  final String id;
  final String storeId;
  final String categoryId;
  final String name;
  final String description;
  final String status;
  final String imageUrl;
  final String createdAt;
  final double rating;
  final int reviewCount;
  final List<VariantMock> variants;

  const ProductMock({
    required this.id,
    required this.storeId,
    required this.categoryId,
    required this.name,
    required this.description,
    required this.status,
    required this.imageUrl,
    required this.createdAt,
    this.rating = 0,
    this.reviewCount = 0,
    required this.variants,
  });

  factory ProductMock.fromJson(Map<String, dynamic> json) {
    var vars = (json['variants'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(VariantMock.fromJson)
        .toList();

    if (vars.isEmpty && json['min_price'] is num) {
      vars = [
        VariantMock(
          '',
          'Standar',
          (json['min_price'] as num).toInt(),
          (json['total_stock'] is num ? (json['total_stock'] as num).toInt() : 1),
        ),
      ];
    }

    final rawImg = (json['image_url'] ?? json['imageUrl'] ?? '').toString();
    final images = json['images'] as List?;
    final firstImg = (images != null && images.isNotEmpty && images.first is Map)
        ? (((images.first as Map)['image_url'] ?? (images.first as Map)['imageUrl'] ?? '').toString())
        : '';
    final imgUrl = rawImg.isNotEmpty ? rawImg : firstImg;

    final storeObj = json['store'];
    final catObj = json['category'];
    final storeIdRaw =
        (storeObj is Map ? storeObj['id'] : null) ?? json['store_id'] ?? json['storeId'] ?? '';
    final catIdRaw =
        (catObj is Map ? catObj['id'] : null) ?? json['category_id'] ?? json['categoryId'] ?? '';
    final rawRating = json['rating'] ?? json['avg_rating'] ?? 0;
    final rawReviewCount = json['review_count'] ?? json['reviewCount'] ?? 0;
    return ProductMock(
      id: (json['id'] ?? '').toString(),
      storeId: storeIdRaw.toString(),
      categoryId: catIdRaw.toString(),
      name: (json['name'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      status: (json['status'] ?? 'published').toString().toLowerCase(),
      imageUrl: imgUrl,
      createdAt:
          (json['created_at'] ?? json['createdAt'] ?? DateTime.now().toIso8601String()).toString(),
      rating: rawRating is num ? rawRating.toDouble() : double.tryParse(rawRating.toString()) ?? 0,
      reviewCount: rawReviewCount is num
          ? rawReviewCount.toInt()
          : int.tryParse(rawReviewCount.toString()) ?? 0,
      variants: vars,
    );
  }

  ProductMock copyWith({
    String? storeId,
    String? categoryId,
    String? name,
    String? description,
    String? status,
    String? imageUrl,
    String? createdAt,
    double? rating,
    int? reviewCount,
    List<VariantMock>? variants,
  }) =>
      ProductMock(
        id: id,
        storeId: storeId ?? this.storeId,
        categoryId: categoryId ?? this.categoryId,
        name: name ?? this.name,
        description: description ?? this.description,
        status: status ?? this.status,
        imageUrl: imageUrl ?? this.imageUrl,
        createdAt: createdAt ?? this.createdAt,
        rating: rating ?? this.rating,
        reviewCount: reviewCount ?? this.reviewCount,
        variants: variants ?? this.variants,
      );

  List<VariantMock> get activeVariants => variants.where((v) => v.isActive).toList();

  int get minPrice {
    final pool = activeVariants.isNotEmpty ? activeVariants : variants;
    if (pool.isEmpty) return 0;
    return pool.map((v) => v.price).reduce((a, b) => a < b ? a : b);
  }

  bool get outOfStock => variants.isEmpty || variants.every((v) => !v.isActive || v.stock <= 0);
}

class UserMock {
  final String id;
  final String fullName;
  final String email;
  final String role; // buyer | merchant | admin
  final bool hasStore;
  final String? storeId;
  final String? phone;
  final String? defaultLocation;
  final String? avatarUrl;

  const UserMock({
    required this.id,
    required this.fullName,
    required this.email,
    required this.role,
    required this.hasStore,
    this.storeId,
    this.phone,
    this.defaultLocation,
    this.avatarUrl,
  });

  factory UserMock.fromJson(Map<String, dynamic> json) {
    final storeIdRaw = json['store_id'] ?? json['storeId'];
    final storeId =
        (storeIdRaw != null && storeIdRaw.toString().isNotEmpty) ? storeIdRaw.toString() : null;
    final phoneRaw = json['phone'];
    final locRaw = json['default_location'] ?? json['defaultLocation'];
    final avatarRaw = json['avatar_url'] ?? json['avatarUrl'];
    return UserMock(
      id: (json['id'] ?? '').toString(),
      fullName: (json['full_name'] ?? json['fullName'] ?? json['name'] ?? 'User').toString(),
      email: (json['email'] ?? '').toString().toLowerCase().trim(),
      role: (json['role'] ?? 'buyer').toString(),
      hasStore: (json['hasStore'] ?? json['has_store'] ?? false) == true,
      storeId: storeId,
      phone: phoneRaw != null && phoneRaw.toString().isNotEmpty ? phoneRaw.toString() : null,
      defaultLocation:
          locRaw != null && locRaw.toString().isNotEmpty ? locRaw.toString() : null,
      avatarUrl:
          avatarRaw != null && avatarRaw.toString().isNotEmpty ? avatarRaw.toString() : null,
    );
  }

  UserMock copyWith({
    String? fullName,
    String? email,
    String? role,
    String? phone,
    String? defaultLocation,
    String? avatarUrl,
    bool clearAvatarUrl = false,
    bool? hasStore,
    String? storeId,
  }) =>
      UserMock(
        id: id,
        fullName: fullName ?? this.fullName,
        email: email ?? this.email,
        role: role ?? this.role,
        hasStore: hasStore ?? this.hasStore,
        storeId: storeId ?? this.storeId,
        phone: phone ?? this.phone,
        defaultLocation: defaultLocation ?? this.defaultLocation,
        avatarUrl: clearAvatarUrl ? null : (avatarUrl ?? this.avatarUrl),
      );
}

class VoucherMock {
  final String id;
  final String code;
  final String description;
  final String discountType; // 'fixed_amount' | 'percentage'
  final int discountValue;
  final int? maximumDiscount;
  final int minimumSubtotal;
  final String startsAt;
  final String endsAt;
  final bool isActive;
  final int? usageLimit;
  final int usedCount;

  const VoucherMock({
    required this.id,
    required this.code,
    required this.description,
    required this.discountType,
    required this.discountValue,
    this.maximumDiscount,
    required this.minimumSubtotal,
    required this.startsAt,
    required this.endsAt,
    required this.isActive,
    this.usageLimit,
    this.usedCount = 0,
  });

  factory VoucherMock.fromJson(Map<String, dynamic> json) {
    final val = json['discount_value'] ?? json['discountValue'] ?? 0;
    final minSub = json['minimum_subtotal'] ?? json['minimumSubtotal'] ?? 0;
    final maxDisc = json['maximum_discount'] ?? json['maximumDiscount'];
    final limit = json['usage_limit'] ?? json['usageLimit'];
    final used = json['used_count'] ?? json['usedCount'] ?? 0;
    return VoucherMock(
      id: (json['id'] ?? '').toString(),
      code: (json['code'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      discountType: (json['discount_type'] ?? json['discountType'] ?? 'fixed_amount').toString(),
      discountValue: val is num ? val.toInt() : int.tryParse(val.toString()) ?? 0,
      maximumDiscount: maxDisc is num ? maxDisc.toInt() : null,
      minimumSubtotal: minSub is num ? minSub.toInt() : int.tryParse(minSub.toString()) ?? 0,
      startsAt: (json['starts_at'] ?? json['startsAt'] ?? '').toString(),
      endsAt: (json['ends_at'] ?? json['endsAt'] ?? '').toString(),
      isActive: (json['is_active'] ?? json['isActive'] ?? true) == true,
      usageLimit: limit is num ? limit.toInt() : null,
      usedCount: used is num ? used.toInt() : int.tryParse(used.toString()) ?? 0,
    );
  }
}

enum ProductSort { terbaru, termurah, termahal, nama }

class Paged<T> {
  final List<T> data;
  final int total;
  final int page;
  final int limit;
  const Paged(this.data, this.total, this.page, this.limit);
}

class CartLine {
  final String id;
  final String variantId;
  int quantity;
  CartLine({required this.id, required this.variantId, required this.quantity});
}

class CartDetailed {
  final String id;
  final String variantId;
  final int quantity;
  final String productId;
  final String productName;
  final String storeId;
  final String storeName;
  final String variantLabel;
  final int unitPrice;
  final int stock;
  final String imageUrl;
  final bool deliveryAvailable;
  final int deliveryFee;
  final String pickupLocation;
  final bool variantActive;
  final String? blockReason;

  const CartDetailed({
    required this.id,
    required this.variantId,
    required this.quantity,
    required this.productId,
    required this.productName,
    required this.storeId,
    required this.storeName,
    required this.variantLabel,
    required this.unitPrice,
    required this.stock,
    this.imageUrl = '',
    this.deliveryAvailable = false,
    this.deliveryFee = 0,
    this.pickupLocation = '',
    this.variantActive = true,
    this.blockReason,
  });

  int get lineTotal => unitPrice * quantity;
  bool get purchasable => blockReason == null;
}

enum FulfillmentMethod { pickup, merchantDelivery }

class StoreBreakdown {
  final String storeId;
  final String storeName;
  final int subtotal;
  final int discount;
  final int deliveryFee;
  final FulfillmentMethod method;

  const StoreBreakdown({
    required this.storeId,
    required this.storeName,
    required this.subtotal,
    required this.discount,
    required this.deliveryFee,
    required this.method,
  });

  int get total => subtotal - discount + deliveryFee;
}

class CheckoutPreview {
  final List<StoreBreakdown> perStore;
  final int subtotal;
  final int discountTotal;
  final int grandTotal;

  CheckoutPreview({
    required this.perStore,
    required this.subtotal,
    required this.discountTotal,
  }) : grandTotal = perStore.fold(0, (s, p) => s + p.total);

  int get deliveryTotal => perStore.fold(0, (s, p) => s + p.deliveryFee);
}

class PlacedOrder {
  final String id;
  final String storeId;
  final String storeName;
  final int grandTotal;
  final FulfillmentMethod method;

  const PlacedOrder({
    required this.id,
    required this.storeId,
    required this.storeName,
    required this.grandTotal,
    required this.method,
  });
}

class CheckoutResult {
  final String code;
  final List<PlacedOrder> orders;

  const CheckoutResult({required this.code, required this.orders});
}

class OrderItemMock {
  final String name;
  final String variant;
  final int qty;
  final int total;
  final String id;
  final String productId;

  const OrderItemMock(
    this.name,
    this.variant,
    this.qty,
    this.total, {
    this.id = '',
    this.productId = '',
  });
}

class HistoryMock {
  final String from;
  final String to;
  final String? note;
  final String createdAt;

  const HistoryMock(this.from, this.to, [this.note, this.createdAt = '']);
}

class OrderMock {
  final String id;
  final String storeId;
  final String storeName;
  final String buyerId;
  final String? buyerName;
  final String? buyerPhone;
  String status;
  String paymentStatus;
  final FulfillmentMethod method;
  final int deliveryFee;
  final int subtotal;
  final int discount;
  final List<OrderItemMock> items;
  final List<HistoryMock> history;
  final String? handoverLocation;
  final String? buyerNote;
  final String createdAt;
  bool stockReturned = false;

  OrderMock({
    required this.id,
    required this.storeId,
    required this.storeName,
    required this.buyerId,
    this.buyerName,
    this.buyerPhone,
    required this.status,
    required this.paymentStatus,
    required this.method,
    required this.deliveryFee,
    required this.subtotal,
    required this.discount,
    required this.items,
    required this.history,
    this.handoverLocation,
    this.buyerNote,
    this.createdAt = '',
  });

  int get grandTotal => subtotal - discount + deliveryFee;
}

class ReviewMock {
  final String id;
  final String orderItemId;
  final String productId;
  final String buyerId;
  final int rating;
  final String text;
  final String createdAt;

  const ReviewMock({
    required this.id,
    required this.orderItemId,
    required this.productId,
    required this.buyerId,
    required this.rating,
    required this.text,
    required this.createdAt,
  });
}

class ConversationMock {
  final String id;
  final String buyerId;
  final String storeId;
  final String createdAt;
  final bool? isBuyerView;

  const ConversationMock({
    required this.id,
    required this.buyerId,
    required this.storeId,
    required this.createdAt,
    this.isBuyerView,
  });
}

class MessageMock {
  final String id;
  final String conversationId;
  final String senderId;
  final String body;
  final String createdAt;

  const MessageMock({
    required this.id,
    required this.conversationId,
    required this.senderId,
    required this.body,
    required this.createdAt,
  });
}
