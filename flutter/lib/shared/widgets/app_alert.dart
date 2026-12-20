import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

enum AppAlertVariant { info, success, warning, danger }

/// Banner informasi inline bergaya UNIDA untuk form/status halaman.
class AppAlert extends StatelessWidget {
  final String message;
  final AppAlertVariant variant;
  final Widget? trailing;
  final IconData? icon;

  const AppAlert({
    super.key,
    required this.message,
    this.variant = AppAlertVariant.info,
    this.trailing,
    this.icon,
  });

  const AppAlert.info(this.message, {super.key, this.trailing, this.icon})
      : variant = AppAlertVariant.info;

  const AppAlert.success(this.message, {super.key, this.trailing, this.icon})
      : variant = AppAlertVariant.success;

  const AppAlert.warning(this.message, {super.key, this.trailing, this.icon})
      : variant = AppAlertVariant.warning;

  const AppAlert.danger(this.message, {super.key, this.trailing, this.icon})
      : variant = AppAlertVariant.danger;

  @override
  Widget build(BuildContext context) {
    final (bg, fg, defaultIcon) = switch (variant) {
      AppAlertVariant.success => (AppTheme.successSoft, AppTheme.success, Icons.check_circle_outline),
      AppAlertVariant.warning => (AppTheme.warningSoft, AppTheme.warning, Icons.warning_amber_rounded),
      AppAlertVariant.danger => (AppTheme.dangerSoft, AppTheme.danger, Icons.error_outline),
      AppAlertVariant.info => (AppTheme.infoSoft, AppTheme.info, Icons.info_outline),
    };

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: fg.withValues(alpha: 0.28)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon ?? defaultIcon, color: fg, size: 19),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: TextStyle(color: fg, fontSize: 13, fontWeight: FontWeight.w600, height: 1.35),
            ),
          ),
          if (trailing != null) ...[
            const SizedBox(width: 8),
            trailing!,
          ],
        ],
      ),
    );
  }
}
