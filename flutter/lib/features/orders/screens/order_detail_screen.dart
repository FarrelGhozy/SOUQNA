import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/utils/date_id.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/order_tracking_stepper.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../chat/widgets/floating_chat_sheet.dart';

/// Detail pesanan lengkap: OrderTrackingStepper 4 tahap, rincian COD, ulasan star picker,
/// dan riwayat status berlabel Bahasa Indonesia (tanpa enum mentah).
class OrderDetailScreen extends StatefulWidget {
  final String orderId;
  final bool isMerchant;
  const OrderDetailScreen({super.key, required this.orderId, this.isMerchant = false});

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  bool _loading = true;
  bool _busy = false;
  String? _err;
  OrderMock? _o;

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
      final order = await _api.getOrder(widget.orderId);
      if (!mounted) return;
      if (order == null) {
        setState(() => _err = 'Pesanan tidak ditemukan.');
      } else {
        setState(() => _o = order);
      }
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _act(String action, String label) async {
    setState(() => _busy = true);
    try {
      final res = await _api.transitionOrder(
        widget.orderId,
        action,
        isMerchant: widget.isMerchant,
      );
      if (!mounted) return;
      setState(() => _o = res);
      AppToast.success(context, '$label berhasil.');
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _confirmAction(
    String action, {
    required String title,
    required String message,
    required String confirmLabel,
    required String toastLabel,
    bool isDanger = false,
    bool isGold = false,
  }) async {
    final ok = await showConfirmDialog(
      context,
      title: title,
      message: message,
      confirmLabel: confirmLabel,
      isDanger: isDanger,
      isGold: isGold,
    );
    if (ok) await _act(action, toastLabel);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Detail Pesanan'),
      ),
      body: _loading
          ? const SingleChildScrollView(
              child: ResponsiveContent(maxWidth: 880, child: OrderListSkeleton(count: 3)),
            )
          : _err != null
              ? ErrorView(message: _err!, onRetry: _load)
              : _o == null
                  ? const EmptyState(
                      icon: Icons.receipt_long_outlined,
                      title: 'Pesanan Tidak Ditemukan',
                      description: 'Pesanan ini tidak tersedia atau bukan milik Anda.',
                    )
                  : _buildBody(_o!),
    );
  }

  Widget _buildBody(OrderMock order) {
    final pending = order.status == 'pending_merchant_confirmation';
    final accepted = order.status == 'accepted';
    final handed = order.status == 'ready_for_pickup' || order.status == 'out_for_delivery';
    final methodStr =
        order.method == FulfillmentMethod.merchantDelivery ? 'merchant_delivery' : 'pickup';

    final actions = <Widget>[
      OutlinedButton.icon(
        icon: const Icon(Icons.chat_outlined, size: 16),
        label: Text(widget.isMerchant ? 'Chat Pembeli' : 'Hubungi Penjual'),
        onPressed: () => unawaited(
          widget.isMerchant
              ? FloatingChatSheet.show(
                  context,
                  storeId: order.storeId,
                  buyerId: order.buyerId,
                )
              : FloatingChatSheet.show(context, storeId: order.storeId),
        ),
      ),
      if (!widget.isMerchant && pending)
        OutlinedButton(
          style: OutlinedButton.styleFrom(
            foregroundColor: AppTheme.danger,
            side: const BorderSide(color: AppTheme.danger),
          ),
          onPressed: _busy
              ? null
              : () => _confirmAction(
                    'cancel',
                    title: 'Batalkan Pesanan',
                    message:
                        'Apakah Anda yakin ingin membatalkan pesanan ini? Stok produk akan dikembalikan otomatis.',
                    confirmLabel: 'Ya, Batalkan',
                    toastLabel: 'Pembatalan pesanan',
                    isDanger: true,
                  ),
          child: const Text('Batalkan Pesanan'),
        ),
      if (!widget.isMerchant && handed)
        ElevatedButton(
          onPressed: _busy ? null : () => _act('received', 'Konfirmasi terima barang'),
          child: const Text('Saya Sudah Terima Barang'),
        ),
      if (widget.isMerchant && pending) ...[
        ElevatedButton(
          onPressed: _busy ? null : () => _act('accept', 'Penerimaan pesanan'),
          child: const Text('Terima Pesanan'),
        ),
        OutlinedButton(
          style: OutlinedButton.styleFrom(
            foregroundColor: AppTheme.danger,
            side: const BorderSide(color: AppTheme.danger),
          ),
          onPressed: _busy
              ? null
              : () => _confirmAction(
                    'reject',
                    title: 'Tolak Pesanan',
                    message:
                        'Apakah Anda yakin ingin menolak pesanan ini? Stok produk akan dikembalikan ke toko.',
                    confirmLabel: 'Ya, Tolak',
                    toastLabel: 'Penolakan pesanan',
                    isDanger: true,
                  ),
          child: const Text('Tolak Pesanan'),
        ),
      ],
      if (widget.isMerchant && accepted && order.method == FulfillmentMethod.pickup)
        ElevatedButton(
          onPressed: _busy ? null : () => _act('ready', 'Status siap diambil'),
          child: const Text('Tandai Siap Diambil'),
        ),
      if (widget.isMerchant && accepted && order.method == FulfillmentMethod.merchantDelivery)
        ElevatedButton(
          onPressed: _busy ? null : () => _act('out', 'Status pengantaran'),
          child: const Text('Antar Sekarang'),
        ),
      if (widget.isMerchant &&
          (handed || order.status == 'received_by_buyer') &&
          order.paymentStatus == 'unpaid')
        ElevatedButton.icon(
          style: ElevatedButton.styleFrom(
            backgroundColor: AppTheme.unidaGold,
            foregroundColor: AppTheme.unidaNavy,
          ),
          icon: const Icon(Icons.check_circle_outline, size: 17),
          onPressed: _busy
              ? null
              : () => _confirmAction(
                    'paid',
                    title: 'Konfirmasi Pelunasan Tunai (COD)',
                    message:
                        'Pastikan Anda telah menerima uang tunai fisik sebesar ${formatIDR(order.grandTotal)} dari pembeli.',
                    confirmLabel: 'Sudah Terima Uang',
                    toastLabel: 'Konfirmasi pelunasan COD',
                    isGold: true,
                  ),
          label: const Text('Tandai Lunas COD'),
        ),
    ];

    return RefreshIndicator(
      onRefresh: _load,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: ResponsiveContent(
          maxWidth: 880,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              OrderTrackingStepper(status: order.status, method: order.method),
              const SizedBox(height: 14),

              // Ringkasan Order
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Text(
                            widget.isMerchant
                                ? ((order.buyerName != null && order.buyerName!.isNotEmpty)
                                    ? order.buyerName!
                                    : 'Pembeli SOUQNA')
                                : order.storeName,
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 17,
                              color: AppTheme.unidaNavy,
                            ),
                          ),
                          if (!widget.isMerchant)
                            Text(
                              order.storeName,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 12.5,
                                color: AppTheme.unidaBlue,
                              ),
                            ),
                        ],
                      ),
                      if (widget.isMerchant) ...[
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            const Icon(Icons.phone_outlined, size: 15, color: AppTheme.unidaBlue),
                            const SizedBox(width: 6),
                            Text(
                              (order.buyerPhone != null && order.buyerPhone!.isNotEmpty)
                                  ? order.buyerPhone!
                                  : 'Nomor telepon belum diisi pembeli',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: (order.buyerPhone != null && order.buyerPhone!.isNotEmpty)
                                    ? AppTheme.unidaBlue
                                    : AppTheme.muted,
                              ),
                            ),
                          ],
                        ),
                      ],
                      const SizedBox(height: 4),
                      Text(
                        order.createdAt.isNotEmpty
                            ? '${formatDateWIB(order.createdAt)} WIB · No. Pesanan: ${order.id}'
                            : 'No. Pesanan: ${order.id}',
                        style: const TextStyle(fontSize: 11.5, color: AppTheme.muted),
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          StatusBadge.orderStatus(order.status),
                          StatusBadge.paymentStatus(order.paymentStatus),
                          StatusBadge.deliveryMethod(methodStr),
                        ],
                      ),
                      if (order.handoverLocation != null && order.handoverLocation!.isNotEmpty) ...[
                        const Divider(height: 20),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Icon(Icons.location_on_outlined,
                                size: 17, color: AppTheme.unidaBlue),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                'Titik Serah Terima: ${order.handoverLocation}',
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: AppTheme.unidaNavy,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                      if (order.buyerNote != null && order.buyerNote!.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Text(
                          'Catatan Pembeli: "${order.buyerNote}"',
                          style: const TextStyle(
                            fontSize: 12.5,
                            color: AppTheme.muted,
                            fontStyle: FontStyle.italic,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),

              // Aksi Kontekstual
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Aksi Pesanan',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          color: AppTheme.unidaNavy,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Wrap(spacing: 8, runSpacing: 8, children: actions),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),

              // Daftar Item & Rincian Biaya
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Rincian Item & Pembayaran COD',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: AppTheme.unidaNavy,
                        ),
                      ),
                      const Divider(height: 20),
                      if (order.items.isEmpty)
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 8),
                          child: Text(
                            '(Snapshot item tidak tersedia untuk pesanan seed ini.)',
                            style: TextStyle(color: AppTheme.muted, fontSize: 12.5),
                          ),
                        ),
                      for (final it in order.items) ...[
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 6),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Text(
                                      '${it.name} (${it.variant})',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                        fontSize: 13.5,
                                      ),
                                    ),
                                  ),
                                  Text(
                                    '× ${it.qty}',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w600,
                                      color: AppTheme.muted,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 2),
                              Text(
                                formatIDR(it.total),
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                  color: AppTheme.unidaNavy,
                                ),
                              ),
                              if (!widget.isMerchant &&
                                  order.status == 'completed' &&
                                  it.id.isNotEmpty) ...[
                                const SizedBox(height: 8),
                                _ReviewBox(
                                  api: _api,
                                  buyerId: _auth.session.value?.id ?? '',
                                  itemId: it.id,
                                ),
                              ],
                            ],
                          ),
                        ),
                        const Divider(height: 16),
                      ],
                      _costRow('Subtotal Produk', formatIDR(order.subtotal)),
                      if (order.discount > 0)
                        _costRow(
                          'Diskon Voucher',
                          '−${formatIDR(order.discount)}',
                          valueColor: AppTheme.success,
                        ),
                      _costRow(
                        'Biaya Pengiriman',
                        order.deliveryFee == 0 ? 'Gratis' : formatIDR(order.deliveryFee),
                      ),
                      const Divider(height: 18),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Total Tagihan COD',
                                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5),
                              ),
                              Text(
                                'Siapkan uang tunai pas saat serah terima',
                                style: TextStyle(fontSize: 11.5, color: AppTheme.muted),
                              ),
                            ],
                          ),
                          Text(
                            formatIDR(order.grandTotal),
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 19,
                              color: AppTheme.unidaNavy,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),

              // Riwayat Status (Bahasa Indonesia via StatusBadge, tanpa enum mentah)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Riwayat Status Pesanan',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: AppTheme.unidaNavy,
                        ),
                      ),
                      const Divider(height: 20),
                      if (order.history.isEmpty)
                        const Text(
                          'Belum ada catatan riwayat status.',
                          style: TextStyle(color: AppTheme.muted, fontSize: 13),
                        )
                      else
                        for (final h in order.history)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  margin: const EdgeInsets.only(top: 6),
                                  width: 8,
                                  height: 8,
                                  decoration: const BoxDecoration(
                                    color: AppTheme.unidaBlue,
                                    shape: BoxShape.circle,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      StatusBadge.orderStatus(h.to),
                                      const SizedBox(height: 4),
                                      Text(
                                        [
                                          if (h.createdAt.isNotEmpty)
                                            '${formatDateWIB(h.createdAt)} WIB',
                                          if (h.note != null && h.note!.isNotEmpty) h.note!,
                                        ].join(' — '),
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: AppTheme.muted,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }

  Widget _costRow(String label, String value, {Color? valueColor}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(label, style: const TextStyle(fontSize: 13, color: AppTheme.muted)),
            Text(
              value,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: valueColor ?? AppTheme.unidaText,
              ),
            ),
          ],
        ),
      );
}

class _ReviewBox extends StatefulWidget {
  final ApiClient api;
  final String buyerId;
  final String itemId;

  const _ReviewBox({
    required this.api,
    required this.buyerId,
    required this.itemId,
  });

  @override
  State<_ReviewBox> createState() => _ReviewBoxState();
}

class _ReviewBoxState extends State<_ReviewBox> {
  ReviewMock? _review;
  int _rating = 5;
  final _text = TextEditingController();
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    unawaited(
      widget.api.getReviewForItem(widget.itemId).then((r) {
        if (mounted) setState(() => _review = r);
      }),
    );
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _sending = true);
    try {
      final r = await widget.api.createReview(
        buyerId: widget.buyerId,
        orderItemId: widget.itemId,
        rating: _rating,
        text: _text.text,
      );
      if (!mounted) return;
      setState(() => _review = r);
      AppToast.success(context, 'Ulasan berhasil disimpan.');
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_review != null) {
      return Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: AppTheme.surfaceMuted,
          borderRadius: BorderRadius.circular(AppTheme.radiusSm),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Text(
                  'Ulasanmu: ',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppTheme.muted),
                ),
                for (var s = 1; s <= 5; s++)
                  Icon(
                    s <= _review!.rating ? Icons.star_rounded : Icons.star_border_rounded,
                    size: 15,
                    color: s <= _review!.rating ? AppTheme.unidaGold : AppTheme.borderStrong,
                  ),
              ],
            ),
            if (_review!.text.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text(_review!.text, style: const TextStyle(fontSize: 12.5)),
            ],
          ],
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppTheme.surfaceMuted,
        borderRadius: BorderRadius.circular(AppTheme.radiusSm),
        border: Border.all(color: AppTheme.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Text(
                'Beri Rating:',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
              const SizedBox(width: 6),
              for (var s = 1; s <= 5; s++)
                IconButton(
                  constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                  padding: EdgeInsets.zero,
                  icon: Icon(
                    s <= _rating ? Icons.star_rounded : Icons.star_border_rounded,
                    size: 22,
                    color: s <= _rating ? AppTheme.unidaGold : AppTheme.borderStrong,
                  ),
                  onPressed: () => setState(() => _rating = s),
                ),
            ],
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _text,
                  maxLength: 500,
                  decoration: const InputDecoration(
                    hintText: 'Tulis ulasan Anda (opsional)',
                    counterText: '',
                    contentPadding: EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              ElevatedButton(
                style: ElevatedButton.styleFrom(minimumSize: const Size(0, 40)),
                onPressed: _sending ? null : _submit,
                child: const Text('Kirim'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
