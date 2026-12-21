import 'package:flutter/material.dart';

/// Tema & token resmi SOUQNA — Acuan Biru UNIDA Gontor (`docs/design-system.md`).
class AppTheme {
  AppTheme._();

  // Brand UNIDA Tokens
  static const Color unidaNavy = Color(0xFF0B2A4A);
  static const Color unidaNavyDark = Color(0xFF071D34);
  static const Color unidaBlue = Color(0xFF1E6091);
  static const Color unidaBlueHover = Color(0xFF164E77);
  static const Color unidaGold = Color(0xFFD4AF37);
  static const Color unidaGoldSoft = Color(0xFFFBF3D9);
  static const Color unidaBg = Color(0xFFF1F5F9);
  static const Color unidaText = Color(0xFF0F172A);

  // Spacing & Radius Tokens
  static const double radiusSm = 8;
  static const double radiusMd = 12;
  static const double radiusLg = 16;
  static const double radiusFull = 999;

  // Semantics
  static const Color surface = Colors.white;
  static const Color surfaceMuted = Color(0xFFF8FAFC);
  static const Color border = Color(0xFFE2E8F0);
  static const Color borderStrong = Color(0xFFCBD5E1);
  static const Color muted = Color(0xFF64748B);
  static const Color success = Color(0xFF15803D);
  static const Color successSoft = Color(0xFFDCFCE7);
  static const Color warning = Color(0xFFB45309);
  static const Color warningSoft = Color(0xFFFEF3C7);
  static const Color danger = Color(0xFFB91C1C);
  static const Color dangerSoft = Color(0xFFFEE2E2);
  static const Color info = Color(0xFF0369A1);
  static const Color infoSoft = Color(0xFFE0F2FE);

  // Brand Topbar Gradient
  static const LinearGradient topBarGradient = LinearGradient(
    begin: Alignment.centerLeft,
    end: Alignment.centerRight,
    colors: [unidaBlue, unidaBlueHover, unidaNavy],
    stops: [0.0, 0.40, 1.0],
  );

  static const BoxDecoration topBarDecoration = BoxDecoration(
    gradient: topBarGradient,
    border: Border(
      bottom: BorderSide(color: unidaGold, width: 2),
    ),
  );

  static Widget get topBarFlexibleSpace => Container(
        decoration: topBarDecoration,
      );

  // Helper label Bahasa Indonesia (single source of truth, tanpa enum mentah).
  static String orderStatusLabel(String status) => switch (status.toLowerCase()) {
        'created' => 'Pesanan dibuat',
        'pending_merchant_confirmation' => 'Menunggu konfirmasi',
        'accepted' => 'Diterima merchant',
        'ready_for_pickup' => 'Siap diambil',
        'out_for_delivery' => 'Sedang diantar',
        'received_by_buyer' => 'Diterima, menunggu pelunasan',
        'completed' => 'Selesai',
        'rejected' => 'Ditolak',
        'cancelled' => 'Dibatalkan',
        _ => status,
      };

  static String paymentStatusLabel(String status) =>
      status.toLowerCase() == 'paid' ? 'Lunas (COD)' : 'Belum dibayar';

  static String deliveryMethodLabel(String method) =>
      method.toLowerCase().contains('delivery') ? 'Diantar merchant' : 'Ambil sendiri';

  static String productStatusLabel(String status) => switch (status.toLowerCase()) {
        'published' => 'Tayang',
        'draft' => 'Draf',
        'hidden' => 'Disembunyikan',
        'suspended' => 'Ditangguhkan',
        _ => status,
      };

  static String storeStatusLabel(String status) => switch (status.toLowerCase()) {
        'active' => 'Aktif',
        'inactive' => 'Nonaktif',
        'suspended' => 'Ditangguhkan',
        _ => status,
      };

  static const ColorScheme colorScheme = ColorScheme.light(
    primary: unidaBlue,
    onPrimary: Colors.white,
    secondary: unidaGold,
    onSecondary: unidaNavy,
    surface: surface,
    onSurface: unidaText,
    error: danger,
    onError: Colors.white,
  );

  static ThemeData get lightTheme {
    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: unidaBg,
      fontFamily: 'Plus Jakarta Sans',
      appBarTheme: const AppBarTheme(
        backgroundColor: unidaNavy,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          fontFamily: 'Plus Jakarta Sans',
          color: Colors.white,
          fontSize: 18,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.2,
        ),
      ),
      bottomNavigationBarTheme: const BottomNavigationBarThemeData(
        backgroundColor: unidaNavy,
        selectedItemColor: unidaGold,
        unselectedItemColor: Color(0xCCFFFFFF),
        selectedLabelStyle: TextStyle(fontWeight: FontWeight.w700, fontSize: 11),
        unselectedLabelStyle: TextStyle(fontWeight: FontWeight.w500, fontSize: 11),
        type: BottomNavigationBarType.fixed,
        elevation: 8,
      ),
      navigationRailTheme: const NavigationRailThemeData(
        backgroundColor: unidaNavy,
        useIndicator: false,
        indicatorColor: Colors.transparent,
        selectedIconTheme: IconThemeData(color: unidaGold),
        unselectedIconTheme: IconThemeData(color: Color(0xCCFFFFFF)),
        selectedLabelTextStyle: TextStyle(
          fontFamily: 'Plus Jakarta Sans',
          color: unidaGold,
          fontWeight: FontWeight.w700,
          fontSize: 12,
        ),
        unselectedLabelTextStyle: TextStyle(
          fontFamily: 'Plus Jakarta Sans',
          color: Color(0xCCFFFFFF),
          fontWeight: FontWeight.w500,
          fontSize: 11,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: unidaNavy,
        indicatorColor: unidaGoldSoft,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) {
            return const TextStyle(color: unidaGold, fontWeight: FontWeight.w700, fontSize: 12);
          }
          return const TextStyle(
            color: Color(0xCCFFFFFF),
            fontWeight: FontWeight.w500,
            fontSize: 11,
          );
        }),
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          side: const BorderSide(color: border, width: 1),
          borderRadius: BorderRadius.circular(radiusMd),
        ),
        margin: EdgeInsets.zero,
      ),
      dividerTheme: const DividerThemeData(color: border, thickness: 1, space: 1),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusMd),
          borderSide: const BorderSide(color: border, width: 1),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusMd),
          borderSide: const BorderSide(color: border, width: 1),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusMd),
          borderSide: const BorderSide(color: unidaBlue, width: 2),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusMd),
          borderSide: const BorderSide(color: danger, width: 1),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusMd),
          borderSide: const BorderSide(color: danger, width: 2),
        ),
        labelStyle: const TextStyle(color: muted, fontSize: 14),
        hintStyle: const TextStyle(color: muted, fontSize: 14),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: unidaBlue,
          foregroundColor: Colors.white,
          minimumSize: const Size(0, 44),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(radiusMd),
          ),
          textStyle: const TextStyle(
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 14,
            fontWeight: FontWeight.w700,
          ),
          elevation: 0,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: unidaNavy,
          side: const BorderSide(color: borderStrong),
          minimumSize: const Size(0, 44),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(radiusMd),
          ),
          textStyle: const TextStyle(
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 14,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: unidaNavy,
        contentTextStyle: const TextStyle(
          fontFamily: 'Plus Jakarta Sans',
          color: Colors.white,
          fontSize: 13,
          fontWeight: FontWeight.w500,
        ),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(radiusMd)),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(radiusLg)),
        titleTextStyle: const TextStyle(
          fontFamily: 'Plus Jakarta Sans',
          color: unidaNavy,
          fontSize: 18,
          fontWeight: FontWeight.w800,
        ),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: surface,
        selectedColor: unidaGoldSoft,
        side: const BorderSide(color: border),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(radiusFull)),
        labelStyle: const TextStyle(
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 12,
          fontWeight: FontWeight.w600,
          color: unidaNavy,
        ),
      ),
    );
  }
}
