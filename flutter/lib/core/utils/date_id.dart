import 'package:intl/intl.dart';

/// Tanggal WIB (+7) untuk seluruh layar SOUQNA; aman terhadap string kosong/invalid.
String formatDateWIB(String iso) {
  if (iso.trim().isEmpty) return '-';
  final parsed = DateTime.tryParse(iso);
  if (parsed == null) return '-';
  final dt = parsed.toUtc().add(const Duration(hours: 7));
  return DateFormat('d MMM y, HH:mm', 'id_ID').format(dt);
}
