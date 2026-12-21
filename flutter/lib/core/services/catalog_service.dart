import 'package:dio/dio.dart';
import '../auth/mock_auth.dart';
import '../config/app_config.dart';
import '../mocks/mock_store.dart';
import '../models/app_models.dart';
import '../network/api_exception.dart';
import '../network/dio_client.dart';

class CatalogService {
  CatalogService({DioClient? client, MockStore? store})
      : _client = client ?? DioClient.instance,
        _mock = store ?? MockStore.instance;

  final DioClient _client;
  final MockStore _mock;

  ProductMock _attachMockRating(ProductMock product) {
    final matching = _mock.reviews.where((r) => r.productId == product.id).toList();
    if (matching.isEmpty) {
      return product.copyWith(rating: 0, reviewCount: 0);
    }
    final avg = matching.fold<int>(0, (sum, r) => sum + r.rating) / matching.length;
    return product.copyWith(
      rating: (avg * 10).round() / 10.0,
      reviewCount: matching.length,
    );
  }

  Future<List<Category>> getCategories() async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/categories');
        final list = res.data?['data'] as List? ?? const [];
        return list.whereType<Map<String, dynamic>>().map(Category.fromJson).toList();
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat kategori.');
      }
    }
    await _mock.ensureLoaded();
    await _mock.delay(30);
    return _mock.categoriesSeed.where((c) => c.isActive).toList();
  }

  Future<List<StoreMock>> getStores() async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/stores');
        final list = res.data?['data'] as List? ?? const [];
        return list.whereType<Map<String, dynamic>>().map(StoreMock.fromJson).toList();
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat daftar toko.');
      }
    }
    await _mock.ensureLoaded();
    await _mock.delay(30);
    return _mock.allStores().where((s) => s.status == 'active').toList();
  }

  Future<Paged<ProductMock>> getProducts({
    String? q,
    String? categoryId,
    int? minPrice,
    int? maxPrice,
    ProductSort sort = ProductSort.terbaru,
    int page = 1,
    int limit = 12,
  }) async {
    final safeMin = minPrice != null && minPrice >= 0 ? minPrice : null;
    final safeMax = maxPrice != null && maxPrice >= 0 ? maxPrice : null;

    if (!AppConfig.useMock) {
      try {
        final sortStr = switch (sort) {
          ProductSort.termurah => 'price_asc',
          ProductSort.termahal => 'price_desc',
          ProductSort.nama => 'name_asc',
          ProductSort.terbaru => 'latest',
        };
        final trimmedQ = q?.trim();
        final trimmedCat = categoryId?.trim();
        final res = await _client.dio.get<Map<String, dynamic>>(
          '/products',
          queryParameters: <String, dynamic>{
            if (trimmedQ != null && trimmedQ.isNotEmpty) 'q': trimmedQ,
            if (trimmedCat != null && trimmedCat.isNotEmpty) 'category_id': trimmedCat,
            'min_price': ?safeMin,
            'max_price': ?safeMax,
            'sort': sortStr,
            'page': page,
            'limit': limit,
          },
        );
        final items = res.data?['data'] as List? ?? const [];
        final meta = res.data?['meta'] as Map<String, dynamic>?;
        final total = meta?['total'] is num ? (meta!['total'] as num).toInt() : items.length;
        final list = items.whereType<Map<String, dynamic>>().map(ProductMock.fromJson).toList();
        return Paged<ProductMock>(list, total, page, limit);
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat katalog produk.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(45);
    final activeIds = _mock.allStores().where((s) => s.status == 'active').map((s) => s.id).toSet();
    var list = _mock
        .allProducts()
        .where((p) => p.status == 'published' && activeIds.contains(p.storeId))
        .toList();

    final query = q?.trim().toLowerCase();
    if (query != null && query.isNotEmpty) {
      list = list
          .where((p) =>
              p.name.toLowerCase().contains(query) || p.description.toLowerCase().contains(query))
          .toList();
    }
    if (categoryId != null && categoryId.isNotEmpty) {
      list = list.where((p) => p.categoryId == categoryId).toList();
    }
    if (safeMin != null) {
      list = list.where((p) => p.variants.any((v) => v.isActive && v.price >= safeMin)).toList();
    }
    if (safeMax != null) {
      list = list.where((p) => p.variants.any((v) => v.isActive && v.price <= safeMax)).toList();
    }

    switch (sort) {
      case ProductSort.termurah:
        list.sort((a, b) => a.minPrice.compareTo(b.minPrice));
      case ProductSort.termahal:
        list.sort((a, b) => b.minPrice.compareTo(a.minPrice));
      case ProductSort.nama:
        list.sort((a, b) => a.name.compareTo(b.name));
      case ProductSort.terbaru:
        list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    }

    final total = list.length;
    final start = ((page - 1) * limit).clamp(0, total);
    final end = (start + limit).clamp(0, total);
    return Paged<ProductMock>(
      list.sublist(start, end).map(_attachMockRating).toList(),
      total,
      page,
      limit,
    );
  }

  Future<ProductMock?> getProduct(String id) async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/products/$id');
        final data = res.data?['data'];
        if (data is! Map<String, dynamic>) return null;
        return ProductMock.fromJson(data);
      } on DioException catch (e) {
        if (e.response?.statusCode == 404) return null;
        throw ApiException.from(e, 'Gagal memuat detail produk.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(35);
    ProductMock? found;
    for (final p in _mock.allProducts()) {
      if (p.id == id) {
        found = p;
        break;
      }
    }
    if (found == null) return null;
    final user = MockAuth.instance.session.value;
    final isAdmin = user?.role == 'admin';
    final isOwner = user?.storeId == found.storeId;
    if (!isAdmin && !isOwner) {
      if (found.status != 'published') return null;
      final store = _mock.allStores().where((s) => s.id == found!.storeId).firstOrNull;
      if (store == null || store.status != 'active') return null;
    }
    return _attachMockRating(found);
  }

  Future<StoreMock?> getStore(String id) async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/stores/$id');
        final data = res.data?['data'];
        if (data is! Map<String, dynamic>) return null;
        return StoreMock.fromJson(data);
      } on DioException catch (e) {
        if (e.response?.statusCode == 404) return null;
        throw ApiException.from(e, 'Gagal memuat detail toko.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(35);
    final found = _mock.allStores().where((s) => s.id == id).firstOrNull;
    if (found == null) return null;
    final user = MockAuth.instance.session.value;
    final isAdmin = user?.role == 'admin';
    final isOwner = user?.id == found.ownerId;
    if (!isAdmin && !isOwner && found.status != 'active') return null;
    return found;
  }

  Future<List<ProductMock>> getStoreProducts(String storeId) async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/stores/$storeId/products');
        final data = res.data?['data'] as List? ?? const [];
        return data
            .whereType<Map<String, dynamic>>()
            .map((p) => ProductMock.fromJson(<String, dynamic>{'store_id': storeId, ...p}))
            .toList();
      } on DioException catch (e) {
        if (e.response?.statusCode == 404) return const [];
        throw ApiException.from(e, 'Gagal memuat produk toko.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(35);
    final store = _mock.allStores().where((s) => s.id == storeId).firstOrNull;
    if (store == null) return const [];
    final user = MockAuth.instance.session.value;
    final isAdmin = user?.role == 'admin';
    final isOwner = user?.id == store.ownerId || user?.storeId == store.id;
    if (!isAdmin && !isOwner && store.status != 'active') return const [];
    return _mock
        .allProducts()
        .where((p) => p.storeId == storeId && p.status == 'published')
        .map(_attachMockRating)
        .toList();
  }
}
