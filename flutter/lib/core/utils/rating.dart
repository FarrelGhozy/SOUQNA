import '../models/app_models.dart';

/// Helper tunggal untuk menampilkan rating di `ProductCard`.
/// Sementara selaras dengan web FE (deterministik dari ID produk) agar mudah
/// diganti ke `avg_rating` & `review_count` riil ketika backend menyediakannya.
({String rating, int reviewCount}) productDisplayRating(ProductMock product) {
  final id = product.id.isEmpty ? 'prod-01' : product.id;
  final rating = (4.7 + (id.codeUnitAt(id.length - 1) % 4) / 10).toStringAsFixed(1);
  final reviewCount = 8 + (id.codeUnitAt(0) % 25);
  return (rating: rating, reviewCount: reviewCount);
}
