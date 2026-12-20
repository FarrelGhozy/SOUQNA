import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_alert.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/skeleton_box.dart';
import 'checkout_success_screen.dart';

/// Checkout COD multi-toko: pre-fill lokasi default user, opsi antar hanya jika tersedia,
/// catatan pembeli, auto-recalc debounced, & tata letak 2 kolom di Tablet/Web.
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _api = ApiClient.instance;
  final _code = TextEditingController();
  final _note = TextEditingController();
  final _locs = <String, TextEditingController>{};
  final _methods = <String, FulfillmentMethod>{};

  Timer? _debounce;
  bool _loading = true;
  bool _calculating = false;
  bool _submitting = false;
  String? _err;

  List<CartDetailed> _validLines = const [];
  int _blockedCount = 0;
  CheckoutPreview? _preview;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _code.dispose();
    _note.dispose();
    for (final c in _locs.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final all = await _api.getCartDetailed();
      final valid = all.where((l) => l.purchasable).toList();
      final defaultLoc = MockAuth.instance.session.value?.defaultLocation ?? '';

      for (final l in valid) {
        _methods.putIfAbsent(l.storeId, () => FulfillmentMethod.pickup);
        _locs.putIfAbsent(l.storeId, () => TextEditingController(text: defaultLoc));
      }
      if (!mounted) return;
      setState(() {
        _validLines = valid;
        _blockedCount = all.length - valid.length;
        _loading = false;
      });
      if (valid.isNotEmpty) {
        await _recalculate();
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _err = e.toString().replaceFirst('Exception: ', '');
          _loading = false;
        });
      }
    }
  }

  Map<String, String> get _locationsMap =>
      {for (final e in _locs.entries) e.key: e.value.text.trim()};

  Future<void> _recalculate() async {
    if (_validLines.isEmpty) return;
    setState(() {
      _calculating = true;
      _err = null;
    });
    try {
      final p = await _api.validateCheckout(
        items: _validLines
            .map((l) => CartLine(id: l.id, variantId: l.variantId, quantity: l.quantity))
            .toList(),
        methods: _methods,
        locations: _locationsMap,
        voucherCode: _code.text.trim().isEmpty ? null : _code.text.trim(),
      );
      if (mounted) setState(() => _preview = p);
    } catch (e) {
      if (mounted) {
        setState(() {
          _preview = null;
          _err = e.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) setState(() => _calculating = false);
    }
  }

  void _scheduleRecalc() {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), () => unawaited(_recalculate()));
  }

  Future<void> _submitOrder() async {
    setState(() {
      _submitting = true;
      _err = null;
    });
    try {
      final res = await _api.checkout(
        methods: _methods,
        locations: _locationsMap,
        voucherCode: _code.text.trim().isEmpty ? null : _code.text.trim(),
        buyerNote: _note.text.trim().isEmpty ? null : _note.text.trim(),
      );
      if (!mounted) return;
      AppToast.success(context, 'Pesanan COD berhasil dibuat!');
      await Navigator.of(context).pushReplacement<void, void>(
        MaterialPageRoute<void>(builder: (_) => CheckoutSuccessScreen(result: res)),
      );
    } catch (e) {
      final msg = e.toString().replaceFirst('Exception: ', '');
      if (mounted) {
        setState(() {
          _err = msg;
          _preview = null;
        });
        AppToast.error(context, msg);
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Checkout COD'),
      ),
      body: _loading
          ? const SingleChildScrollView(
              child: ResponsiveContent(maxWidth: 1080, child: OrderListSkeleton(count: 3)),
            )
          : _validLines.isEmpty
              ? const EmptyState(
                  icon: Icons.shopping_cart_outlined,
                  title: 'Tidak Ada Item Siap Dicheckout',
                  description: 'Tambahkan produk yang tersedia ke keranjang terlebih dahulu.',
                )
              : _buildContent(),
    );
  }

  Widget _buildContent() {
    final storeIds = _methods.keys.toList();

    final formPane = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_err != null) ...[
          AppAlert.danger(_err!),
          const SizedBox(height: 12),
        ],
        if (_blockedCount > 0) ...[
          AppAlert.warning(
            '$_blockedCount produk tidak tersedia di keranjang dilewati pada checkout ini.',
          ),
          const SizedBox(height: 12),
        ],
        for (final sid in storeIds)
          Builder(
            builder: (_) {
              final storeLines = _validLines.where((l) => l.storeId == sid).toList();
              final first = storeLines.first;
              final canDeliver = first.deliveryAvailable;
              final currentMethod = canDeliver ? _methods[sid]! : FulfillmentMethod.pickup;

              return Card(
                margin: const EdgeInsets.only(bottom: 12),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.storefront, size: 18, color: AppTheme.unidaBlue),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              first.storeName,
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 15,
                                color: AppTheme.unidaNavy,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      for (final l in storeLines)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 2),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(
                                  '${l.productName} (${l.variantLabel}) × ${l.quantity}',
                                  style: const TextStyle(fontSize: 12.5, color: AppTheme.muted),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                formatIDR(l.lineTotal),
                                style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                              ),
                            ],
                          ),
                        ),
                      const Divider(height: 20),
                      const Text(
                        'Metode Penyerahan',
                        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          ChoiceChip(
                            label: const Text('Ambil di Gerai (Gratis)'),
                            selected: currentMethod == FulfillmentMethod.pickup,
                            onSelected: (_) {
                              setState(() => _methods[sid] = FulfillmentMethod.pickup);
                              unawaited(_recalculate());
                            },
                          ),
                          if (canDeliver)
                            ChoiceChip(
                              label: Text(
                                'Diantar (${first.deliveryFee == 0 ? 'Gratis' : '+${formatIDR(first.deliveryFee)}'})',
                              ),
                              selected: currentMethod == FulfillmentMethod.merchantDelivery,
                              onSelected: (_) {
                                setState(() => _methods[sid] = FulfillmentMethod.merchantDelivery);
                                unawaited(_recalculate());
                              },
                            ),
                        ],
                      ),
                      if (!canDeliver)
                        Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Text(
                            'Toko ini hanya melayani ambil langsung di: ${first.pickupLocation.isEmpty ? 'Gerai toko' : first.pickupLocation}.',
                            style: const TextStyle(fontSize: 12, color: AppTheme.muted),
                          ),
                        ),
                      if (currentMethod == FulfillmentMethod.merchantDelivery) ...[
                        const SizedBox(height: 12),
                        TextField(
                          controller: _locs[sid],
                          onChanged: (_) => _scheduleRecalc(),
                          decoration: const InputDecoration(
                            labelText: 'Lokasi Titik Temu Pengantaran*',
                            hintText: 'Cth: Asrama Ibnu Rusyd Lt. 2 / Gedung Terpadu',
                            prefixIcon: Icon(Icons.location_on_outlined, color: AppTheme.unidaBlue),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              );
            },
          ),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Voucher & Catatan',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: AppTheme.unidaNavy,
                  ),
                ),
                const Divider(height: 20),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _code,
                        textCapitalization: TextCapitalization.characters,
                        onChanged: (_) => _scheduleRecalc(),
                        decoration: const InputDecoration(
                          labelText: 'Kode Voucher (Opsional)',
                          hintText: 'Cth: HEMAT5K',
                          prefixIcon: Icon(Icons.confirmation_number_outlined, color: AppTheme.unidaBlue),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      style: ElevatedButton.styleFrom(minimumSize: const Size(0, 48)),
                      onPressed: _calculating ? null : _recalculate,
                      child: const Text('Terapkan'),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _note,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    labelText: 'Catatan untuk Penjual (Opsional)',
                    hintText: 'Cth: Sambal dipisah, dibungkus rapi...',
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        const AppAlert.info(
          'Bayar di Tempat (COD): Pesanan diproses merchant, lalu Anda membayar tunai pas saat serah terima di kampus.',
        ),
      ],
    );

    final summaryPane = Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Ringkasan COD',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: AppTheme.unidaNavy,
                  ),
                ),
                if (_calculating)
                  const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
              ],
            ),
            const Divider(height: 20),
            if (_preview == null)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: Text(
                  'Lengkapi lokasi pengantaran atau tekan Terapkan untuk menghitung total pesanan.',
                  style: TextStyle(fontSize: 12.5, color: AppTheme.muted),
                ),
              )
            else ...[
              for (final ps in _preview!.perStore)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        ps.storeName,
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                      ),
                      const SizedBox(height: 2),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            AppTheme.deliveryMethodLabel(
                              ps.method == FulfillmentMethod.merchantDelivery
                                  ? 'merchant_delivery'
                                  : 'pickup',
                            ),
                            style: const TextStyle(fontSize: 12, color: AppTheme.muted),
                          ),
                          Text(
                            formatIDR(ps.total),
                            style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              const Divider(height: 16),
              _summaryRow('Subtotal Produk', formatIDR(_preview!.subtotal)),
              if (_preview!.discountTotal > 0)
                _summaryRow(
                  'Diskon Voucher',
                  '−${formatIDR(_preview!.discountTotal)}',
                  valueColor: AppTheme.success,
                ),
              _summaryRow(
                'Total Ongkos Kirim',
                _preview!.deliveryTotal == 0 ? 'Gratis' : formatIDR(_preview!.deliveryTotal),
              ),
              const Divider(height: 18),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Total Bayar COD',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                  ),
                  Text(
                    formatIDR(_preview!.grandTotal),
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 19,
                      color: AppTheme.unidaNavy,
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed:
                  (_submitting || _calculating || _preview == null || _err != null) ? null : _submitOrder,
              child: Text(_submitting ? 'Memproses Pesanan...' : 'Buat Pesanan COD'),
            ),
          ],
        ),
      ),
    );

    return SingleChildScrollView(
      child: ResponsiveContent(
        maxWidth: 1080,
        child: ResponsiveTwoPane(
          primary: formPane,
          secondary: summaryPane,
          primaryFlex: 7,
          secondaryFlex: 4,
          gap: 20,
        ),
      ),
    );
  }

  Widget _summaryRow(String label, String value, {Color? valueColor}) => Padding(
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
