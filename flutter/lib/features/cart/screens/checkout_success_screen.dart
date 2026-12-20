import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/utils/money.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/responsive_layout.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../orders/screens/order_detail_screen.dart';

/// Halaman sukses checkout COD dengan daftar order per toko yang dapat langsung dibuka.
class CheckoutSuccessScreen extends StatelessWidget {
  final CheckoutResult result;
  const CheckoutSuccessScreen({super.key, required this.result});

  @override
  Widget build(BuildContext context) {
    final totalAll = result.orders.fold<int>(0, (s, o) => s + o.grandTotal);

    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Pesanan Berhasil Dibuat'),
      ),
      body: SingleChildScrollView(
        child: ResponsiveContent(
          maxWidth: 640,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    children: [
                      Container(
                        width: 64,
                        height: 64,
                        decoration: const BoxDecoration(
                          color: AppTheme.successSoft,
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.check_circle_rounded,
                          color: AppTheme.success,
                          size: 40,
                        ),
                      ),
                      const SizedBox(height: 14),
                      const Text(
                        'Alhamdulillah, Pesanan COD Dibuat!',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 19,
                          fontWeight: FontWeight.w800,
                          color: AppTheme.unidaNavy,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Kode Checkout: ${result.code}',
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.unidaBlue,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Siapkan uang tunai total ${formatIDR(totalAll)} saat serah terima pesanan.',
                        textAlign: TextAlign.center,
                        style: const TextStyle(fontSize: 13, color: AppTheme.muted),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'Rincian Pesanan per Toko (${result.orders.length})',
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: AppTheme.unidaNavy,
                ),
              ),
              const SizedBox(height: 8),
              for (final o in result.orders)
                Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: ListTile(
                    leading: const CircleAvatar(
                      backgroundColor: AppTheme.infoSoft,
                      child: Icon(Icons.storefront, color: AppTheme.unidaBlue, size: 20),
                    ),
                    title: Text(
                      o.storeName,
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                    ),
                    subtitle: Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        children: [
                          StatusBadge.deliveryMethod(
                            o.method == FulfillmentMethod.merchantDelivery
                                ? 'merchant_delivery'
                                : 'pickup',
                          ),
                          Text(
                            'ID: ${o.id.toUpperCase()}',
                            style: const TextStyle(fontSize: 11.5, color: AppTheme.muted),
                          ),
                        ],
                      ),
                    ),
                    trailing: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          formatIDR(o.grandTotal),
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            color: AppTheme.unidaNavy,
                            fontSize: 13.5,
                          ),
                        ),
                        const Text(
                          'Lihat >',
                          style: TextStyle(
                            fontSize: 11,
                            color: AppTheme.unidaBlue,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                    onTap: () => unawaited(
                      Navigator.of(context).push<void>(
                        MaterialPageRoute<void>(
                          builder: (_) => OrderDetailScreen(orderId: o.id, isMerchant: false),
                        ),
                      ),
                    ),
                  ),
                ),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst),
                child: const Text('Kembali ke Beranda'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
