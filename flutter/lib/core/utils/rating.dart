import '../models/app_models.dart';

/// Helper tunggal untuk menampilkan rating riil di `ProductCard`.
/// Mengembalikan `rating = null` bila produk belum memiliki ulasan.
({String? rating, int reviewCount}) productDisplayRating(ProductMock product) {
  if (product.reviewCount <= 0) {
    return (rating: null, reviewCount: 0);
  }
  return (rating: product.rating.toStringAsFixed(1), reviewCount: product.reviewCount);
}
