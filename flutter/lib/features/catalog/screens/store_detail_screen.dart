import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../mocks/products_mock.dart';
import '../../../mocks/stores_mock.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/product_card.dart';
import '../../chat/widgets/floating_chat_sheet.dart';
import '../../orders/screens/merchant_orders_screen.dart';
import 'product_detail_screen.dart';

// Detail toko + produk toko; inactive diberi banner.
class StoreDetailScreen extends StatefulWidget {
  final String storeId;
  const StoreDetailScreen({super.key, required this.storeId});
  @override
  State<StoreDetailScreen> createState() => _StoreDetailScreenState();
}

class _StoreDetailScreenState extends State<StoreDetailScreen> {
  final _api = ApiClient();
  bool loading = true;
  String? error;
  StoreMock? store;
  List<ProductMock> prods = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { loading = true; error = null; });
    try {
      final s = await _api.getStore(widget.storeId);
      if (s == null) { setState(() => error = 'Toko tidak ditemukan.'); return; }
      final ps = await _api.getStoreProducts(s.id);
      setState(() { store = s; prods = ps; });
    } catch (_) {
      setState(() => error = 'Gagal memuat toko. Coba lagi.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Detail Toko'),
      ),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : error != null
              ? Center(child: Text(error!, style: const TextStyle(color: Colors.red)))
              : store == null
                  ? const Center(child: Text('Toko tidak ada.'))
                  : _body(),
    );
  }

  Widget _body() {
    final s = store!;
    final off = s.status != 'active';
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text(s.name, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
        Text(s.description),
        Text('Pickup: ${s.pickupLocation} · ${s.deliveryAvailable ? 'Antar' : 'Pickup saja'}',
            style: const TextStyle(color: Colors.grey)),
        if (off) Text('Toko ${s.status} — produk tidak bisa checkout.', style: const TextStyle(color: Colors.red)),
        const SizedBox(height: 10),
        SizedBox(
          width: double.infinity,
          child: (MockAuth.instance.session.value?.id == s.ownerId)
              ? OutlinedButton.icon(
                  icon: const Icon(Icons.store_outlined, color: AppTheme.unidaNavy, size: 18),
                  label: const Text('Ini tokomu - Kelola Pesanan'),
                  onPressed: () => Navigator.of(context).push<void>(
                    MaterialPageRoute<void>(
                      builder: (_) => MerchantOrdersScreen(ownerId: s.ownerId),
                    ),
                  ),
                )
              : OutlinedButton.icon(
                  icon: const Icon(Icons.chat_outlined, color: AppTheme.unidaBlue, size: 18),
                  label: const Text('Chat Toko'),
                  onPressed: () => FloatingChatSheet.show(context, storeId: s.id),
                ),
        ),
        const SizedBox(height: 14),
        Text('Produk toko (${prods.length})', style: const TextStyle(fontWeight: FontWeight.bold)),
        if (prods.isEmpty) const Text('Toko ini belum punya produk aktif.')
        else GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          childAspectRatio: 0.70,
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          children: prods.map((p) => ProductCard(
            p: p,
            storeName: s.name,
            onTap: () => Navigator.of(context).push<void>(
              MaterialPageRoute<void>(builder: (_) => ProductDetailScreen(productId: p.id))),
          )).toList(),
        ),
      ],
    );
  }
}
