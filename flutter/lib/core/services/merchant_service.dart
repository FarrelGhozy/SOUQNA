import 'package:dio/dio.dart';
import '../auth/mock_auth.dart';
import '../config/app_config.dart';
import '../mocks/mock_store.dart';
import '../models/app_models.dart';
import '../network/api_exception.dart';
import '../network/dio_client.dart';

class MerchantService {
  MerchantService({DioClient? client, MockStore? store})
      : _client = client ?? DioClient.instance,
        _mock = store ?? MockStore.instance;

  final DioClient _client;
  final MockStore _mock;

  Future<StoreMock?> getMyStore(String ownerId) async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/merchant/store');
        final data = res.data?['data'];
        if (data is! Map<String, dynamic>) return null;
        return StoreMock.fromJson(<String, dynamic>{...data, 'owner_id': data['owner_id'] ?? ownerId});
      } on DioException catch (e) {
        if (e.response?.statusCode == 404) return null;
        throw ApiException.from(e, 'Gagal memuat toko.');
      }
    }
    await _mock.ensureLoaded();
    await _mock.delay(30);
    return _mock.myStore(ownerId);
  }

  Future<StoreMock> createMyStore({
    required String ownerId,
    required String name,
    String description = '',
    String logoUrl = '',
    required String pickupLocation,
    required bool deliveryAvailable,
    required int deliveryFee,
  }) async {
    if (name.trim().length < 3) throw const ApiException('Nama toko minimal 3 karakter.');
    if (pickupLocation.trim().isEmpty) throw const ApiException('Lokasi pickup wajib diisi.');
    if (deliveryAvailable && deliveryFee < 0) {
      throw const ApiException('Biaya antar tidak boleh negatif.');
    }
    final normalizedFee = deliveryAvailable ? deliveryFee : 0;

    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.post<Map<String, dynamic>>(
          '/merchant/store',
          data: <String, dynamic>{
            'name': name.trim(),
            'description': description.trim().isEmpty ? 'Toko merchant SOUQNA.' : description.trim(),
            'pickup_location': pickupLocation.trim(),
            'delivery_available': deliveryAvailable,
            'delivery_fee': normalizedFee,
            if (logoUrl.trim().isNotEmpty) 'logo_url': logoUrl.trim(),
          },
        );
        final data = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        final st = StoreMock.fromJson(<String, dynamic>{...data, 'owner_id': ownerId});
        await MockAuth.instance.attachStore(st.id);
        return st;
      } catch (e) {
        throw ApiException.from(e, 'Gagal membuat toko.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(50);
    if (_mock.myStore(ownerId) != null) {
      throw const ApiException('Akun ini sudah memiliki toko — 1 akun hanya 1 toko.');
    }
    final s = StoreMock(
      id: 'store-${DateTime.now().millisecondsSinceEpoch}',
      name: name.trim(),
      description: description.trim().isEmpty ? 'Toko merchant SOUQNA.' : description.trim(),
      pickupLocation: pickupLocation.trim(),
      deliveryAvailable: deliveryAvailable,
      deliveryFee: normalizedFee,
      status: 'active',
      ownerId: ownerId,
      logoUrl: logoUrl.trim().isNotEmpty ? logoUrl.trim() : null,
    );
    _mock.extraStores.add(s);
    await MockAuth.instance.attachStore(s.id);
    return s;
  }

  Future<StoreMock> updateMyStore({
    required String ownerId,
    String? name,
    String? description,
    String? logoUrl,
    String? pickupLocation,
    bool? deliveryAvailable,
    int? deliveryFee,
  }) async {
    if (name != null && name.trim().length < 3) {
      throw const ApiException('Nama toko minimal 3 karakter.');
    }
    if (pickupLocation != null && pickupLocation.trim().isEmpty) {
      throw const ApiException('Lokasi pickup wajib diisi.');
    }
    if (deliveryFee != null && deliveryFee < 0) {
      throw const ApiException('Biaya antar tidak boleh negatif.');
    }
    final effectiveFee = deliveryAvailable == false ? 0 : deliveryFee;

    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.patch<Map<String, dynamic>>(
          '/merchant/store',
          data: <String, dynamic>{
            if (name != null) 'name': name.trim(),
            if (description != null) 'description': description.trim(),
            if (logoUrl != null) 'logo_url': logoUrl.trim(),
            if (pickupLocation != null) 'pickup_location': pickupLocation.trim(),
            'delivery_available': ?deliveryAvailable,
            'delivery_fee': ?effectiveFee,
          },
        );
        final data = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        return StoreMock.fromJson(<String, dynamic>{...data, 'owner_id': ownerId});
      } catch (e) {
        throw ApiException.from(e, 'Gagal memperbarui toko.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(45);
    final cur = _mock.myStore(ownerId);
    if (cur == null) throw const ApiException('Belum punya toko.');
    final nextDeliv = deliveryAvailable ?? cur.deliveryAvailable;
    final upd = cur.copyWith(
      name: (name ?? cur.name).trim(),
      description: (description ?? cur.description).trim(),
      logoUrl: logoUrl != null && logoUrl.trim().isNotEmpty ? logoUrl.trim() : null,
      clearLogo: logoUrl != null && logoUrl.trim().isEmpty,
      pickupLocation: (pickupLocation ?? cur.pickupLocation).trim(),
      deliveryAvailable: nextDeliv,
      deliveryFee: nextDeliv ? (effectiveFee ?? cur.deliveryFee) : 0,
    );
    final i = _mock.extraStores.indexWhere((e) => e.id == cur.id);
    if (i >= 0) {
      _mock.extraStores[i] = upd;
    } else {
      _mock.storeOv[cur.id] = upd;
      await _mock.saveStoreOverrides();
    }
    return upd;
  }

  Future<List<ProductMock>> getMyProducts(String storeId) async {
    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.get<Map<String, dynamic>>('/merchant/products');
        final items = res.data?['data'] as List? ?? const [];
        return items
            .whereType<Map<String, dynamic>>()
            .map((p) => ProductMock.fromJson(<String, dynamic>{'store_id': storeId, ...p}))
            .toList();
      } catch (e) {
        throw ApiException.from(e, 'Gagal memuat daftar produk toko.');
      }
    }
    await _mock.ensureLoaded();
    await _mock.delay(35);
    final list = _mock.allProducts().where((p) => p.storeId == storeId).toList();
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  Future<ProductMock> createMyProduct({
    required String storeId,
    required String ownerId,
    required String name,
    required String categoryId,
    String description = '',
    String status = 'draft',
    String imageUrl = '',
    required List<VariantMock> variants,
  }) async {
    if (name.trim().length < 3) throw const ApiException('Nama produk minimal 3 karakter.');
    if (!['draft', 'published', 'hidden'].contains(status)) {
      throw const ApiException('Status produk tidak valid.');
    }
    if (variants.isEmpty) throw const ApiException('Produk minimal punya 1 varian.');
    for (final v in variants) {
      if (v.label.trim().isEmpty) throw const ApiException('Label varian wajib diisi.');
      if (v.price < 0 || v.stock < 0) {
        throw const ApiException('Harga/stok varian tidak boleh negatif.');
      }
    }

    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.post<Map<String, dynamic>>(
          '/merchant/products',
          data: <String, dynamic>{
            'category_id': categoryId,
            'name': name.trim(),
            'description': description.trim().isEmpty ? '-' : description.trim(),
            'status': status.toUpperCase(),
            'variants': variants
                .map(
                  (v) => <String, dynamic>{
                    'label': v.label.trim(),
                    'price': v.price,
                    'stock_quantity': v.stock,
                    'is_active': v.isActive,
                  },
                )
                .toList(),
            if (imageUrl.trim().isNotEmpty)
              'images': [
                <String, dynamic>{'image_url': imageUrl.trim(), 'sort_order': 0}
              ],
          },
        );
        final data = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        return ProductMock.fromJson(<String, dynamic>{'store_id': storeId, ...data});
      } catch (e) {
        throw ApiException.from(e, 'Gagal menambah produk.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(50);
    final st = _mock.myStore(ownerId);
    if (st == null || st.id != storeId) throw const ApiException('Belum punya toko.');
    final id = 'prod-${DateTime.now().millisecondsSinceEpoch}';
    final p = ProductMock(
      id: id,
      storeId: storeId,
      categoryId: categoryId,
      name: name.trim(),
      description: description.trim().isEmpty ? '-' : description.trim(),
      status: status,
      imageUrl: imageUrl.trim(),
      createdAt: DateTime.now().toUtc().toIso8601String(),
      variants: [
        for (var i = 0; i < variants.length; i++)
          VariantMock(
            'var-${DateTime.now().millisecondsSinceEpoch}-$i',
            variants[i].label.trim(),
            variants[i].price,
            variants[i].stock,
            variants[i].isActive,
          ),
      ],
    );
    _mock.extraProducts.add(p);
    return _mock.effectiveProduct(p);
  }

  Future<ProductMock> updateMyProduct({
    required String ownerId,
    required String productId,
    String? name,
    String? categoryId,
    String? description,
    String? status,
    String? imageUrl,
  }) async {
    if (name != null && name.trim().length < 3) {
      throw const ApiException('Nama produk minimal 3 karakter.');
    }
    if (status != null && !['draft', 'published', 'hidden'].contains(status)) {
      throw const ApiException('Status produk tidak valid.');
    }

    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.patch<Map<String, dynamic>>(
          '/merchant/products/$productId',
          data: <String, dynamic>{
            if (name != null) 'name': name.trim(),
            'category_id': ?categoryId,
            if (description != null) 'description': description.trim(),
            if (status != null) 'status': status.toUpperCase(),
            if (imageUrl != null) 'image_url': imageUrl.trim(),
          },
        );
        final data = res.data?['data'] as Map<String, dynamic>? ?? const <String, dynamic>{};
        return ProductMock.fromJson(data);
      } catch (e) {
        throw ApiException.from(e, 'Gagal memperbarui produk.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(45);
    final st = _mock.myStore(ownerId);
    if (st == null) throw const ApiException('Belum punya toko.');
    final live = _mock.rawProduct(productId);
    if (live == null) throw const ApiException('Produk tidak ditemukan.');
    if (live.storeId != st.id) throw const ApiException('Bukan produk tokomu.');

    final ov = Map<String, String?>.from(_mock.prodOv[productId] ?? const {});
    if (name != null) ov['name'] = name.trim();
    if (categoryId != null) ov['categoryId'] = categoryId;
    if (description != null) ov['description'] = description.trim();
    if (status != null) ov['status'] = status;
    if (imageUrl != null) ov['imageUrl'] = imageUrl.trim();
    _mock.prodOv[productId] = ov;
    return _mock.effectiveProduct(live);
  }

  Future<void> deleteMyProduct({required String ownerId, required String productId}) async {
    if (!AppConfig.useMock) {
      try {
        await _client.dio.delete<Map<String, dynamic>>('/merchant/products/$productId');
        return;
      } catch (e) {
        throw ApiException.from(e, 'Gagal menghapus produk.');
      }
    }
    await _mock.ensureLoaded();
    await _mock.delay(40);
    final st = _mock.myStore(ownerId);
    if (st == null) throw const ApiException('Belum punya toko.');
    final live = _mock.rawProduct(productId);
    if (live == null) throw const ApiException('Produk tidak ditemukan.');
    if (live.storeId != st.id) throw const ApiException('Bukan produk tokomu.');
    final i = _mock.extraProducts.indexWhere((p) => p.id == productId);
    if (i >= 0) {
      _mock.extraProducts.removeAt(i);
      _mock.prodOv.remove(productId);
      _mock.addedVars.remove(productId);
    } else {
      _mock.deletedProd.add(productId);
    }
  }

  Future<VariantMock> createMyVariant({
    required String ownerId,
    required String productId,
    required String label,
    required int price,
    required int stock,
    bool isActive = true,
  }) async {
    if (label.trim().isEmpty) throw const ApiException('Label varian wajib diisi.');
    if (price < 0 || stock < 0) throw const ApiException('Harga/stok tidak boleh negatif.');

    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.post<Map<String, dynamic>>(
          '/merchant/products/$productId/variants',
          data: <String, dynamic>{
            'label': label.trim(),
            'price': price,
            'stock_quantity': stock,
            'is_active': isActive,
          },
        );
        return VariantMock.fromJson(res.data?['data'] as Map<String, dynamic>? ?? const {});
      } catch (e) {
        throw ApiException.from(e, 'Gagal menambah varian.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(40);
    final st = _mock.myStore(ownerId);
    if (st == null) throw const ApiException('Belum punya toko.');
    final live = _mock.rawProduct(productId);
    if (live == null) throw const ApiException('Produk tidak ditemukan.');
    if (live.storeId != st.id) throw const ApiException('Bukan produk tokomu.');
    final v = VariantMock(
      'var-${DateTime.now().millisecondsSinceEpoch}',
      label.trim(),
      price,
      stock,
      isActive,
    );
    (_mock.addedVars[productId] ??= []).add(v);
    _mock.stockOv[v.id] = stock;
    await _mock.saveStock();
    return v;
  }

  Future<VariantMock> updateMyVariant({
    required String ownerId,
    required String variantId,
    String? label,
    int? price,
    int? stock,
    bool? isActive,
  }) async {
    if (label != null && label.trim().isEmpty) {
      throw const ApiException('Label varian wajib diisi.');
    }
    if (price != null && price < 0) throw const ApiException('Harga tidak boleh negatif.');
    if (stock != null && stock < 0) throw const ApiException('Stok tidak boleh negatif.');

    if (!AppConfig.useMock) {
      try {
        final res = await _client.dio.patch<Map<String, dynamic>>(
          '/merchant/variants/$variantId',
          data: <String, dynamic>{
            if (label != null) 'label': label.trim(),
            'price': ?price,
            'stock_quantity': ?stock,
            'is_active': ?isActive,
          },
        );
        return VariantMock.fromJson(res.data?['data'] as Map<String, dynamic>? ?? const {});
      } catch (e) {
        throw ApiException.from(e, 'Gagal memperbarui varian.');
      }
    }

    await _mock.ensureLoaded();
    await _mock.delay(40);
    final st = _mock.myStore(ownerId);
    if (st == null) throw const ApiException('Belum punya toko.');
    final pid = _mock.ownerProductOf(variantId);
    if (pid == null) throw const ApiException('Varian tidak ditemukan.');
    final owner = _mock.rawProduct(pid);
    if (owner == null || owner.storeId != st.id) {
      throw const ApiException('Bukan produk tokomu.');
    }
    final cur = _mock.effectiveProduct(owner).variants.where((v) => v.id == variantId).firstOrNull;
    if (cur == null) throw const ApiException('Varian tidak ditemukan.');

    final upd = cur.copyWith(
      label: (label ?? cur.label).trim(),
      price: price ?? cur.price,
      stock: stock ?? cur.stock,
      isActive: isActive ?? cur.isActive,
    );
    _mock.varOv[variantId] = upd;
    _mock.stockOv[variantId] = upd.stock;
    await _mock.saveStock();
    return upd;
  }
}
