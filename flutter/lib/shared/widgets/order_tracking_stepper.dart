import 'package:flutter/material.dart';
import '../../core/models/app_models.dart';
import '../theme/app_theme.dart';

/// Timeline visual 4 tahap pesanan COD (parity `OrderTrackingStepper.tsx`).
class OrderTrackingStepper extends StatelessWidget {
  final String status;
  final FulfillmentMethod method;

  const OrderTrackingStepper({
    super.key,
    required this.status,
    required this.method,
  });

  int _stepIndex() => switch (status.toLowerCase()) {
        'pending_merchant_confirmation' => 0,
        'accepted' => 1,
        'ready_for_pickup' || 'out_for_delivery' => 2,
        'received_by_buyer' || 'completed' => 3,
        _ => 0,
      };

  @override
  Widget build(BuildContext context) {
    final lower = status.toLowerCase();
    if (lower == 'cancelled' || lower == 'rejected') {
      final isCancelled = lower == 'cancelled';
      return Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppTheme.dangerSoft,
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          border: Border.all(color: AppTheme.danger),
        ),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: const BoxDecoration(
                color: AppTheme.danger,
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.warning_amber_rounded, color: Colors.white, size: 22),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isCancelled
                        ? 'Pesanan Ini Telah Dibatalkan'
                        : 'Pesanan Ini Ditolak oleh Penjual',
                    style: const TextStyle(
                      color: AppTheme.danger,
                      fontWeight: FontWeight.w800,
                      fontSize: 14,
                    ),
                  ),
                  const SizedBox(height: 2),
                  const Text(
                    'Transaksi ini tidak dilanjutkan. Tidak ada kewajiban pembayaran tunai.',
                    style: TextStyle(color: AppTheme.unidaText, fontSize: 12),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    final current = _stepIndex();
    final isPickup = method == FulfillmentMethod.pickup;
    final steps = [
      (title: 'Menunggu\nToko', icon: Icons.access_time_rounded),
      (title: 'Diproses\nPenjual', icon: Icons.storefront_outlined),
      (
        title: isPickup ? 'Siap\nDiambil' : 'Sedang\nDiantar',
        icon: isPickup ? Icons.shopping_bag_outlined : Icons.delivery_dining_outlined,
      ),
      (title: 'Selesai\n& Lunas', icon: Icons.check_rounded),
    ];

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.surface,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: AppTheme.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'TAHAPAN PESANAN',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  color: AppTheme.unidaNavy,
                  letterSpacing: 0.6,
                ),
              ),
              Text(
                'Tahap ${current + 1} dari 4',
                style: const TextStyle(fontSize: 12, color: AppTheme.muted, fontWeight: FontWeight.w600),
              ),
            ],
          ),
          const Divider(height: 20),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (var i = 0; i < steps.length; i++)
                Expanded(
                  child: Column(
                    children: [
                      SizedBox(
                        height: 40,
                        child: Stack(
                          alignment: Alignment.center,
                          children: [
                            // Garis konektor kiri
                            if (i > 0)
                              Positioned(
                                left: 0,
                                right: 20,
                                child: Container(
                                  height: 3,
                                  color: i <= current ? AppTheme.unidaBlue : AppTheme.border,
                                ),
                              ),
                            // Garis konektor kanan
                            if (i < steps.length - 1)
                              Positioned(
                                left: 20,
                                right: 0,
                                child: Container(
                                  height: 3,
                                  color: i < current ? AppTheme.unidaBlue : AppTheme.border,
                                ),
                              ),
                            // Lingkaran ikon
                            Container(
                              width: 34,
                              height: 34,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: i < current
                                    ? AppTheme.unidaBlue
                                    : (i == current ? AppTheme.unidaNavy : AppTheme.surfaceMuted),
                                border: Border.all(
                                  color: i == current
                                      ? AppTheme.unidaGold
                                      : (i < current ? AppTheme.unidaBlue : AppTheme.border),
                                  width: i == current ? 2.5 : 1.5,
                                ),
                                boxShadow: i == current
                                    ? [
                                        BoxShadow(
                                          color: AppTheme.unidaGold.withValues(alpha: 0.35),
                                          blurRadius: 0,
                                          spreadRadius: 3,
                                        ),
                                      ]
                                    : null,
                              ),
                              child: Icon(
                                i < current ? Icons.check_rounded : steps[i].icon,
                                size: 17,
                                color: (i <= current) ? Colors.white : AppTheme.muted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        steps[i].title,
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 11,
                          height: 1.25,
                          fontWeight: i == current
                              ? FontWeight.w800
                              : (i < current ? FontWeight.w700 : FontWeight.w500),
                          color: i == current
                              ? AppTheme.unidaNavy
                              : (i < current ? AppTheme.unidaBlue : AppTheme.muted),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          if (lower == 'received_by_buyer') ...[
            const SizedBox(height: 10),
            const Text(
              'Barang sudah diterima pembeli — menunggu konfirmasi uang tunai diterima oleh penjual.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12, color: AppTheme.warning, fontWeight: FontWeight.w600),
            ),
          ],
        ],
      ),
    );
  }
}
