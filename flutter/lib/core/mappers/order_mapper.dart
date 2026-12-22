import '../models/app_models.dart';

/// Cache ulasan per order item dari respons detail order backend.
final Map<String, ReviewMock> orderItemReviewCache = {};

/// Normalisasi status order dari enum Prisma (UPPER_SNAKE) ke format standar klien.
String normalizeOrderStatus(dynamic rawStatus) {
  final st = (rawStatus ?? '').toString().toLowerCase();
  if (st.contains('pending')) return 'pending_merchant_confirmation';
  if (st.contains('accept')) return 'accepted';
  if (st.contains('ready')) return 'ready_for_pickup';
  if (st.contains('out_for_delivery') || st.contains('deliver')) return 'out_for_delivery';
  if (st.contains('received')) return 'received_by_buyer';
  if (st.contains('complete')) return 'completed';
  if (st.contains('cancel')) return 'cancelled';
  if (st.contains('reject')) return 'rejected';
  return 'pending_merchant_confirmation';
}

FulfillmentMethod parseFulfillmentMethod(dynamic raw) {
  final v = (raw ?? 'PICKUP').toString().toUpperCase();
  return v.contains('DELIVERY') ? FulfillmentMethod.merchantDelivery : FulfillmentMethod.pickup;
}

OrderMock mapOrderFromBackend(Map<String, dynamic> o) {
  final storeMap =
      o['store'] is Map<String, dynamic> ? o['store'] as Map<String, dynamic> : null;
  final storeId = (storeMap?['id'] ?? o['store_id'] ?? o['storeId'] ?? '').toString();
  final storeName = (storeMap?['name'] ?? o['store_name'] ?? o['storeName'] ?? '-').toString();
  final method = parseFulfillmentMethod(
    o['delivery_method'] ?? o['deliveryMethod'] ?? o['fulfillment_option'],
  );

  final rawItems = (o['items'] as List? ?? const []).whereType<Map<String, dynamic>>();
  final items = rawItems.map((it) {
    final itemId = (it['id'] ?? '').toString();
    final revRaw = it['review'];
    if (revRaw is Map<String, dynamic> && itemId.isNotEmpty) {
      orderItemReviewCache[itemId] = ReviewMock(
        id: (revRaw['id'] ?? '').toString(),
        orderItemId: itemId,
        productId: (it['product_id'] ?? '').toString(),
        buyerId: (o['buyer_id'] ?? '').toString(),
        rating: revRaw['rating'] is num ? (revRaw['rating'] as num).toInt() : 5,
        text: (revRaw['review_text'] ?? '').toString(),
        createdAt: (revRaw['created_at'] ?? DateTime.now().toIso8601String()).toString(),
      );
    }
    return OrderItemMock(
      (it['product_name'] ?? it['product_name_snapshot'] ?? '').toString(),
      (it['variant_label'] ?? it['variant_options_snapshot'] ?? '').toString(),
      it['quantity'] is num ? (it['quantity'] as num).toInt() : 1,
      it['line_total'] is num ? (it['line_total'] as num).toInt() : 0,
      id: itemId,
      productId: (it['product_id'] ?? '').toString(),
    );
  }).toList();

  final rawHist = (o['status_history'] as List? ?? const []).whereType<Map<String, dynamic>>();
  final history = rawHist
      .map(
        (h) => HistoryMock(
          (h['from_status'] ?? h['fromStatus'] ?? '').toString().toLowerCase(),
          normalizeOrderStatus(h['to_status'] ?? h['toStatus']),
          h['note']?.toString(),
          (h['created_at'] ?? h['createdAt'] ?? '').toString(),
        ),
      )
      .toList();

  final payStatus = (o['payment_status'] ?? o['paymentStatus'] ?? 'unpaid').toString().toLowerCase();
  final noteRaw = o['buyer_note'] ?? o['buyerNote'];
  final handoverRaw = o['handover_location_snapshot'] ?? o['handover_location'];
  final buyerNameRaw = o['buyer_name_snapshot'] ?? o['buyerNameSnapshot'] ?? o['buyer_name'];
  final buyerPhoneRaw = o['buyer_phone_snapshot'] ?? o['buyerPhoneSnapshot'] ?? o['buyer_phone'];
  final trimmedPhone = buyerPhoneRaw?.toString().trim() ?? '';
  final validPhone =
      trimmedPhone.isNotEmpty && trimmedPhone != '-' && RegExp(r'\d').hasMatch(trimmedPhone)
          ? trimmedPhone
          : null;

  return OrderMock(
    id: (o['id'] ?? o['order_id'] ?? '').toString(),
    storeId: storeId,
    storeName: storeName,
    buyerId: (o['buyer_id'] ?? o['buyerId'] ?? '').toString(),
    buyerName: buyerNameRaw != null && buyerNameRaw.toString().trim().isNotEmpty
        ? buyerNameRaw.toString().trim()
        : null,
    buyerPhone: validPhone,
    status: normalizeOrderStatus(o['status']),
    paymentStatus: payStatus == 'paid' ? 'paid' : 'unpaid',
    method: method,
    deliveryFee: o['delivery_fee'] is num ? (o['delivery_fee'] as num).toInt() : 0,
    subtotal: o['subtotal'] is num ? (o['subtotal'] as num).toInt() : 0,
    discount: o['discount_amount'] is num ? (o['discount_amount'] as num).toInt() : 0,
    items: items,
    history: history,
    handoverLocation: handoverRaw != null && handoverRaw.toString().isNotEmpty
        ? handoverRaw.toString()
        : null,
    buyerNote: noteRaw != null && noteRaw.toString().isNotEmpty ? noteRaw.toString() : null,
    createdAt: (o['created_at'] ?? o['createdAt'] ?? '').toString(),
  );
}
