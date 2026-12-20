import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Modal konfirmasi reusable untuk aksi destruktif atau penting (COD, hapus, batal, logout).
Future<bool> showConfirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  String confirmLabel = 'Ya, Lanjutkan',
  String cancelLabel = 'Batal',
  bool isDanger = false,
  bool isGold = false,
}) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 400),
        child: Text(
          message,
          style: const TextStyle(fontSize: 14, color: AppTheme.unidaText, height: 1.45),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(ctx).pop(false),
          child: Text(cancelLabel, style: const TextStyle(color: AppTheme.muted)),
        ),
        ElevatedButton(
          style: ElevatedButton.styleFrom(
            backgroundColor: isDanger
                ? AppTheme.danger
                : (isGold ? AppTheme.unidaGold : AppTheme.unidaBlue),
            foregroundColor: isGold ? AppTheme.unidaNavy : Colors.white,
          ),
          onPressed: () => Navigator.of(ctx).pop(true),
          child: Text(confirmLabel),
        ),
      ],
    ),
  );
  return result == true;
}
