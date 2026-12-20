import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Lencana status resmi SOUQNA — label Bahasa Indonesia terpusat.
class StatusBadge extends StatelessWidget {
  final String label;
  final Color backgroundColor;
  final Color textColor;
  final BorderSide? border;
  final IconData? icon;

  const StatusBadge({
    super.key,
    required this.label,
    required this.backgroundColor,
    required this.textColor,
    this.border,
    this.icon,
  });

  factory StatusBadge.orderStatus(String status) {
    final lower = status.toLowerCase();
    final label = AppTheme.orderStatusLabel(lower);
    return switch (lower) {
      'pending_merchant_confirmation' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.warningSoft,
          textColor: AppTheme.warning,
          icon: Icons.hourglass_empty,
        ),
      'accepted' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.infoSoft,
          textColor: AppTheme.info,
          icon: Icons.check_circle_outline,
        ),
      'ready_for_pickup' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.infoSoft,
          textColor: AppTheme.info,
          icon: Icons.storefront,
        ),
      'out_for_delivery' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.infoSoft,
          textColor: AppTheme.info,
          icon: Icons.delivery_dining,
        ),
      'received_by_buyer' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.warningSoft,
          textColor: AppTheme.warning,
          icon: Icons.handshake_outlined,
        ),
      'completed' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.successSoft,
          textColor: AppTheme.success,
          icon: Icons.verified_outlined,
        ),
      'rejected' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.dangerSoft,
          textColor: AppTheme.danger,
          icon: Icons.cancel_outlined,
        ),
      'cancelled' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.surfaceMuted,
          textColor: AppTheme.muted,
          border: const BorderSide(color: AppTheme.border),
          icon: Icons.block,
        ),
      _ => StatusBadge(
          label: label,
          backgroundColor: AppTheme.surfaceMuted,
          textColor: AppTheme.muted,
        ),
    };
  }

  factory StatusBadge.paymentStatus(String status) {
    final isPaid = status.toLowerCase() == 'paid';
    return StatusBadge(
      label: AppTheme.paymentStatusLabel(status),
      backgroundColor: isPaid ? AppTheme.successSoft : AppTheme.warningSoft,
      textColor: isPaid ? AppTheme.success : AppTheme.warning,
      icon: isPaid ? Icons.check : Icons.access_time,
    );
  }

  factory StatusBadge.deliveryMethod(String method) {
    final isDelivery = method.toLowerCase().contains('delivery');
    return StatusBadge(
      label: AppTheme.deliveryMethodLabel(method),
      backgroundColor: AppTheme.surfaceMuted,
      textColor: AppTheme.unidaNavy,
      border: const BorderSide(color: AppTheme.border),
      icon: isDelivery ? Icons.delivery_dining_outlined : Icons.storefront_outlined,
    );
  }

  factory StatusBadge.productStatus(String status) {
    final lower = status.toLowerCase();
    final label = AppTheme.productStatusLabel(lower);
    return switch (lower) {
      'published' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.successSoft,
          textColor: AppTheme.success,
        ),
      'draft' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.infoSoft,
          textColor: AppTheme.info,
        ),
      'hidden' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.warningSoft,
          textColor: AppTheme.warning,
        ),
      'suspended' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.dangerSoft,
          textColor: AppTheme.danger,
        ),
      _ => StatusBadge(
          label: label,
          backgroundColor: AppTheme.surfaceMuted,
          textColor: AppTheme.muted,
        ),
    };
  }

  factory StatusBadge.storeStatus(String status) {
    final lower = status.toLowerCase();
    final label = AppTheme.storeStatusLabel(lower);
    return switch (lower) {
      'active' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.successSoft,
          textColor: AppTheme.success,
        ),
      'inactive' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.warningSoft,
          textColor: AppTheme.warning,
        ),
      'suspended' => StatusBadge(
          label: label,
          backgroundColor: AppTheme.dangerSoft,
          textColor: AppTheme.danger,
        ),
      _ => StatusBadge(
          label: label,
          backgroundColor: AppTheme.surfaceMuted,
          textColor: AppTheme.muted,
        ),
    };
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(6),
        border: border != null ? Border.fromBorderSide(border!) : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: textColor),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: Text(
              label,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: textColor,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
