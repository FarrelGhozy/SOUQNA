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
import 'order_detail_screen.dart';

enum _OrderFilter { all, pending, inProgress, completed, cancelled }

/// Daftar pesanan pembeli dengan filter status tab & layout responsif.
class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  final _api = ApiClient.instance;
  bool _loading = true;
  String? _err;
  List<OrderMock> _orders = const [];
  _OrderFilter _filter = _OrderFilter.all;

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
      final list = await _api.getOrders();
      if (mounted) setState(() => _orders = list);
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<OrderMock> get _filtered => _orders.where((o) {
        return switch (_filter) {
          _OrderFilter.all => true,
          _OrderFilter.pending => o.status == 'pending_merchant_confirmation',
          _OrderFilter.inProgress => const [
              'accepted',
              'ready_for_pickup',
              'out_for_delivery',
              'received_by_buyer',
            ].contains(o.status),
          _OrderFilter.completed => o.status == 'completed',
          _OrderFilter.cancelled => const ['cancelled', 'rejected'].contains(o.status),
        };
      }).toList();

  @override
  Widget build(BuildContext context) {
    final tabs = [
      (_OrderFilter.all, 'Semua (${_orders.length})'),
      (_OrderFilter.pending, 'Menunggu'),
      (_OrderFilter.inProgress, 'Diproses'),
      (_OrderFilter.completed, 'Selesai'),
      (_OrderFilter.cancelled, 'Batal / Ditolak'),
    ];

    if (_loading) {
      return const SingleChildScrollView(
        child: ResponsiveContent(maxWidth: 880, child: OrderListSkeleton(count: 3)),
      );
    }
    if (_err != null) return ErrorView(message: _err!, onRetry: _load);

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
                          selected: _filter == key,
                          onSelected: (_) => setState(() => _filter = key),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              if (list.isEmpty)
                EmptyState(
                  icon: Icons.shopping_bag_outlined,
                  title: 'Belum Ada Pesanan',
                  description: _filter == _OrderFilter.all
                      ? 'Yuk jelajahi katalog dan pesan produk dari merchant kampus UNIDA.'
                      : 'Tidak ada pesanan dengan filter status ini.',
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
                                builder: (_) => OrderDetailScreen(orderId: o.id, isMerchant: false),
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
                              children: [
                                Expanded(
                                  child: Row(
                                    children: [
                                      const Icon(Icons.storefront,
                                          size: 16, color: AppTheme.unidaBlue),
                                      const SizedBox(width: 6),
                                      Flexible(
                                        child: Text(
                                          o.storeName,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w800,
                                            fontSize: 14,
                                            color: AppTheme.unidaNavy,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  o.id.toUpperCase(),
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: AppTheme.muted,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                            if (o.createdAt.isNotEmpty) ...[
                              const SizedBox(height: 2),
                              Text(
                                '${formatDateWIB(o.createdAt)} WIB',
                                style: const TextStyle(fontSize: 11.5, color: AppTheme.muted),
                              ),
                            ],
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
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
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
                                const Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      'Lihat Rincian',
                                      style: TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w700,
                                        color: AppTheme.unidaBlue,
                                      ),
                                    ),
                                    SizedBox(width: 4),
                                    Icon(Icons.chevron_right, size: 16, color: AppTheme.unidaBlue),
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
}
