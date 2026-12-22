import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/utils/date_id.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../chat/widgets/floating_chat_sheet.dart';
import '../../orders/screens/order_detail_screen.dart';

enum _MerchantTab { all, pending, active, completed, cancelled }

/// Pesanan masuk merchant dengan filter tab status + counter (parity `MerchantOrdersPage.tsx`).
class MerchantOrdersScreen extends StatefulWidget {
  final String ownerId;
  final bool isEmbedded;

  const MerchantOrdersScreen({
    super.key,
    required this.ownerId,
    this.isEmbedded = false,
  });

  @override
  State<MerchantOrdersScreen> createState() => _MerchantOrdersScreenState();
}

class _MerchantOrdersScreenState extends State<MerchantOrdersScreen> {
  final _api = ApiClient.instance;
  bool _loading = true;
  String? _err;
  List<OrderMock> _orders = const [];
  _MerchantTab _tab = _MerchantTab.all;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _err = null;
    });
    try {
      final list = await _api.getMerchantOrders(widget.ownerId);
      if (mounted) setState(() => _orders = list);
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<OrderMock> get _filtered => _orders.where((o) {
        return switch (_tab) {
          _MerchantTab.all => true,
          _MerchantTab.pending => o.status == 'pending_merchant_confirmation',
          _MerchantTab.active => const [
              'accepted',
              'ready_for_pickup',
              'out_for_delivery',
              'received_by_buyer',
            ].contains(o.status),
          _MerchantTab.completed => o.status == 'completed',
          _MerchantTab.cancelled => const ['rejected', 'cancelled'].contains(o.status),
        };
      }).toList();

  Widget _buildBody(BuildContext context) {
    if (_loading) {
      return const SingleChildScrollView(
        child: ResponsiveContent(maxWidth: 880, child: OrderListSkeleton(count: 3)),
      );
    }
    if (_err != null) return ErrorView(message: _err!, onRetry: _load);

    final pendingCount =
        _orders.where((o) => o.status == 'pending_merchant_confirmation').length;
    final tabs = [
      (_MerchantTab.all, 'Semua (${_orders.length})'),
      (_MerchantTab.pending, 'Menunggu ($pendingCount)'),
      (_MerchantTab.active, 'Diproses'),
      (_MerchantTab.completed, 'Selesai'),
      (_MerchantTab.cancelled, 'Batal / Ditolak'),
    ];
    final list = _filtered;

    return RefreshIndicator(
      onRefresh: _load,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: ResponsiveContent(
          maxWidth: 880,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final (key, label) in tabs)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(label),
                          selected: _tab == key,
                          onSelected: (_) => setState(() => _tab = key),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              if (list.isEmpty)
                const EmptyState(
                  icon: Icons.receipt_long_outlined,
                  title: 'Tidak Ada Pesanan',
                  description: 'Belum ada pesanan masuk pada kategori filter ini.',
                )
              else
                for (final o in list)
                  Card(
                    margin: const EdgeInsets.only(bottom: 12),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                      onTap: () => unawaited(
                        Navigator.of(context)
                            .push<void>(
                              MaterialPageRoute<void>(
                                builder: (_) => OrderDetailScreen(orderId: o.id, isMerchant: true),
                              ),
                            )
                            .then((_) => _load()),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        (o.buyerName != null && o.buyerName!.isNotEmpty)
                                            ? o.buyerName!
                                            : 'Pembeli SOUQNA',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w800,
                                          fontSize: 15,
                                          color: AppTheme.unidaNavy,
                                        ),
                                      ),
                                      if (o.buyerPhone != null && o.buyerPhone!.isNotEmpty) ...[
                                        const SizedBox(height: 1),
                                        Text(
                                          o.buyerPhone!,
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w600,
                                            color: AppTheme.unidaBlue,
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  '${o.items.length} Barang',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: AppTheme.muted,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 3),
                            Text(
                              o.createdAt.isNotEmpty
                                  ? '${formatDateWIB(o.createdAt)} WIB · No. Pesanan: ${o.id}'
                                  : 'No. Pesanan: ${o.id}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 11, color: AppTheme.muted),
                            ),
                            const Divider(height: 18),
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              children: [
                                StatusBadge.orderStatus(o.status),
                                StatusBadge.paymentStatus(o.paymentStatus),
                                StatusBadge.deliveryMethod(
                                  o.method == FulfillmentMethod.merchantDelivery
                                      ? 'merchant_delivery'
                                      : 'pickup',
                                ),
                              ],
                            ),
                            if (o.handoverLocation != null && o.handoverLocation!.isNotEmpty) ...[
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  const Icon(Icons.location_on_outlined,
                                      size: 14, color: AppTheme.muted),
                                  const SizedBox(width: 4),
                                  Expanded(
                                    child: Text(
                                      o.handoverLocation!,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(fontSize: 12, color: AppTheme.muted),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                            const SizedBox(height: 12),
                            Wrap(
                              spacing: 10,
                              runSpacing: 8,
                              alignment: WrapAlignment.spaceBetween,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text(
                                      'Total Tagihan COD',
                                      style: TextStyle(fontSize: 11, color: AppTheme.muted),
                                    ),
                                    Text(
                                      formatIDR(o.grandTotal),
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w800,
                                        fontSize: 16,
                                        color: AppTheme.unidaNavy,
                                      ),
                                    ),
                                  ],
                                ),
                                Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    OutlinedButton.icon(
                                      style: OutlinedButton.styleFrom(
                                        minimumSize: const Size(0, 36),
                                        padding: const EdgeInsets.symmetric(horizontal: 10),
                                      ),
                                      icon: const Icon(Icons.chat_outlined, size: 15),
                                      label: const Text('Chat', style: TextStyle(fontSize: 12)),
                                      onPressed: () => unawaited(
                                        FloatingChatSheet.show(
                                          context,
                                          storeId: o.storeId,
                                          buyerId: o.buyerId,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    ElevatedButton(
                                      style: ElevatedButton.styleFrom(
                                        minimumSize: const Size(0, 36),
                                        padding: const EdgeInsets.symmetric(horizontal: 12),
                                      ),
                                      onPressed: () => unawaited(
                                        Navigator.of(context)
                                            .push<void>(
                                              MaterialPageRoute<void>(
                                                builder: (_) => OrderDetailScreen(
                                                  orderId: o.id,
                                                  isMerchant: true,
                                                ),
                                              ),
                                            )
                                            .then((_) => _load()),
                                      ),
                                      child: Text(
                                        const {'completed', 'cancelled', 'rejected'}.contains(o.status)
                                            ? 'Rincian'
                                            : 'Proses',
                                        style: const TextStyle(fontSize: 12),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
              const SizedBox(height: 16),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final body = _buildBody(context);
    if (widget.isEmbedded) return body;

    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Pesanan Masuk (Merchant)'),
      ),
      body: body,
    );
  }
}
