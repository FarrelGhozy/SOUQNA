import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Helper toast/snackbar seragam di seluruh layar Flutter SOUQNA.
class AppToast {
  AppToast._();

  static void show(
    BuildContext context,
    String message, {
    Color background = AppTheme.unidaNavy,
    IconData icon = Icons.info_outline,
    Duration duration = const Duration(seconds: 3),
  }) {
    final messenger = ScaffoldMessenger.maybeOf(context);
    if (messenger == null) return;
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: background,
          duration: duration,
          behavior: SnackBarBehavior.floating,
          content: Row(
            children: [
              Icon(icon, color: Colors.white, size: 18),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  message,
                  style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
        ),
      );
  }

  static void success(BuildContext context, String message) =>
      show(context, message, background: AppTheme.success, icon: Icons.check_circle_outline);

  static void error(BuildContext context, String message) =>
      show(context, message, background: AppTheme.danger, icon: Icons.error_outline);

  static void info(BuildContext context, String message) =>
      show(context, message, background: AppTheme.unidaNavy, icon: Icons.info_outline);
}
