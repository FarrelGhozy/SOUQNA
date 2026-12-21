import 'package:flutter_test/flutter_test.dart';
import 'package:souqna/core/mappers/auth_mapper.dart';
import 'package:souqna/core/mappers/order_mapper.dart';
import 'package:souqna/core/models/app_models.dart';
import 'package:souqna/core/utils/rating.dart';

void main() {
  group('Models & Mappers', () {
    test('ProductMock.fromJson memetakan images[0].image_url dan status lowercase', () {
      final p = ProductMock.fromJson(<String, dynamic>{
        'id': 'prod-99',
        'name': 'Buku Test',
        'status': 'PUBLISHED',
        'store': <String, dynamic>{'id': 'store-01'},
        'category': <String, dynamic>{'id': 'cat-03'},
        'images': [
          <String, dynamic>{'image_url': '/uploads/test.webp'},
        ],
        'variants': [
          <String, dynamic>{
            'id': 'v1',
            'label': 'Standar',
            'price': 25000,
            'stock_quantity': 0,
            'is_active': true,
          },
          <String, dynamic>{
            'id': 'v2',
            'label': 'Nonaktif',
            'price': 10000,
            'stock_quantity': 5,
            'is_active': false,
          },
        ],
      });

      expect(p.imageUrl, '/uploads/test.webp');
      expect(p.status, 'published');
      expect(p.storeId, 'store-01');
      expect(p.categoryId, 'cat-03');
      // Hanya v1 yang aktif tapi stok 0 -> outOfStock wajib true.
      expect(p.outOfStock, isTrue);
      expect(p.minPrice, 25000);
    });

    test('mapUserPayload mendukung respons /me dan Better Auth /get-session', () {
      final fromMe = mapUserPayload(<String, dynamic>{
        'id': 'u-1',
        'email': 'Siti@Kantin.id',
        'roles': ['MERCHANT'],
        'has_store': true,
        'store_id': 'store-01',
        'profile': <String, dynamic>{
          'full_name': 'Siti Kantin',
          'default_location': 'Asrama Putri',
          'avatar_url': '/images/avatars/avatar-student-f1.svg',
        },
      });
      expect(fromMe.email, 'siti@kantin.id');
      expect(fromMe.role, 'merchant');
      expect(fromMe.hasStore, isTrue);
      expect(fromMe.storeId, 'store-01');
      expect(fromMe.defaultLocation, 'Asrama Putri');

      final fromSession = mapUserPayload(<String, dynamic>{
        'user': <String, dynamic>{
          'id': 'u-2',
          'name': 'Budi Kampus',
          'email': 'budi@kampus.ac.id',
          'image': 'https://example.com/a.png',
        },
      });
      expect(fromSession.fullName, 'Budi Kampus');
      expect(fromSession.role, 'buyer');
      expect(fromSession.avatarUrl, 'https://example.com/a.png');
    });

    test('normalizeOrderStatus memetakan enum Prisma termasuk RECEIVED_BY_BUYER', () {
      expect(normalizeOrderStatus('PENDING_MERCHANT_CONFIRMATION'), 'pending_merchant_confirmation');
      expect(normalizeOrderStatus('ACCEPTED'), 'accepted');
      expect(normalizeOrderStatus('READY_FOR_PICKUP'), 'ready_for_pickup');
      expect(normalizeOrderStatus('OUT_FOR_DELIVERY'), 'out_for_delivery');
      expect(normalizeOrderStatus('RECEIVED_BY_BUYER'), 'received_by_buyer');
      expect(normalizeOrderStatus('COMPLETED'), 'completed');
      expect(normalizeOrderStatus('CANCELLED'), 'cancelled');
      expect(normalizeOrderStatus('REJECTED'), 'rejected');
    });

    test('productDisplayRating mengembalikan rating riil atau null bila belum ada ulasan', () {
      const noReview = ProductMock(
        id: 'prod-01',
        storeId: 'store-01',
        categoryId: 'cat-01',
        name: 'Tes Kosong',
        description: '',
        status: 'published',
        imageUrl: '',
        createdAt: '',
        variants: [],
      );
      final empty = productDisplayRating(noReview);
      expect(empty.rating, isNull);
      expect(empty.reviewCount, 0);

      final withReview = noReview.copyWith(rating: 4.84, reviewCount: 5);
      final r = productDisplayRating(withReview);
      expect(r.rating, '4.8');
      expect(r.reviewCount, 5);
    });
  });
}
