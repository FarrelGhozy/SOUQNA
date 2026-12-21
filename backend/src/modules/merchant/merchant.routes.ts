import { Elysia } from 'elysia';
import { authContext, requireAuth, requireMerchant } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/response.js';
import { merchantOrderService } from './merchant-order.service.js';
import { merchantProductService } from './merchant-product.service.js';
import {
  addVariantSchema,
  createMerchantProductSchema,
  createMerchantStoreSchema,
  merchantOrderIdParamSchema,
  merchantOrderListSchema,
  merchantProductIdParamSchema,
  rejectMerchantOrderSchema,
  updateMerchantProductSchema,
  updateMerchantStoreSchema,
  updateVariantSchema,
} from './merchant.schema.js';
import { merchantStoreService } from './merchant-store.service.js';

export const merchantRoutes = new Elysia({ prefix: '/merchant' })
  .use(authContext)
  .get(
    '/store',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await merchantStoreService.getStore(authed.id);
      return ok(data, 'Detail gerai toko berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Mengambil profil gerai toko milik pengguna yang login',
      },
    }
  )
  .post(
    '/store',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const data = await merchantStoreService.createStore(authed.id, {
        name: body.name,
        description: body.description,
        pickupLocation: body.pickup_location,
        deliveryAvailable: body.delivery_available,
        deliveryFee: body.delivery_fee,
        logoUrl: body.logo_url,
      });
      return ok(data, 'Gerai toko baru berhasil didaftarkan.');
    },
    {
      ...createMerchantStoreSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Mendaftarkan gerai toko baru (1 user = 1 toko)',
      },
    }
  )
  .patch(
    '/store',
    async ({ user, body }) => {
      const { user: authed } = await requireMerchant(user);
      const data = await merchantStoreService.updateStore(authed.id, {
        name: body.name,
        description: body.description,
        pickupLocation: body.pickup_location,
        deliveryAvailable: body.delivery_available,
        deliveryFee: body.delivery_fee,
        logoUrl: body.logo_url,
      });
      return ok(data, 'Profil gerai toko berhasil diperbarui.');
    },
    {
      ...updateMerchantStoreSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Memperbarui informasi gerai toko',
      },
    }
  )
  .get(
    '/products',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await merchantProductService.getProducts(authed.id);
      return ok(data, 'Katalog produk gerai toko berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Mengambil seluruh katalog produk milik toko sendiri',
      },
    }
  )
  .post(
    '/products',
    async ({ user, body }) => {
      const { user: authed } = await requireMerchant(user);
      const data = await merchantProductService.createProduct(authed.id, {
        categoryId: body.category_id,
        name: body.name,
        description: body.description,
        status: body.status,
        variants: body.variants.map((v) => ({
          label: v.label,
          price: v.price,
          stockQuantity: v.stock_quantity,
          sku: v.sku,
        })),
        images: body.images?.map((img) => ({
          imageUrl: img.image_url,
          sortOrder: img.sort_order,
        })),
      });
      return ok(data, 'Produk baru berhasil ditambahkan.');
    },
    {
      ...createMerchantProductSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Membuat produk baru beserta varian awal dan gambar',
      },
    }
  )
  .patch(
    '/products/:id',
    async ({ user, params, body }) => {
      const { user: authed } = await requireMerchant(user);
      const data = await merchantProductService.updateProduct(authed.id, params.id, {
        categoryId: body.category_id,
        name: body.name,
        description: body.description,
        status: body.status,
        imageUrl: body.image_url,
        images: body.images?.map((img) => ({
          imageUrl: img.image_url,
          sortOrder: img.sort_order,
        })),
      });
      return ok(data, 'Produk berhasil diperbarui.');
    },
    {
      ...updateMerchantProductSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Memperbarui data produk toko',
      },
    }
  )
  .delete(
    '/products/:id',
    async ({ user, params }) => {
      const { user: authed } = await requireMerchant(user);
      const result = await merchantProductService.deleteProduct(authed.id, params.id);
      return ok(result, result.message);
    },
    {
      ...merchantProductIdParamSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menghapus atau menyembunyikan produk',
      },
    }
  )
  .post(
    '/products/:id/variants',
    async ({ user, params, body }) => {
      const { user: authed } = await requireMerchant(user);
      const data = await merchantProductService.addVariant(authed.id, params.id, {
        label: body.label,
        price: body.price,
        stockQuantity: body.stock_quantity,
        sku: body.sku,
      });
      return ok(data, 'Varian produk berhasil ditambahkan.');
    },
    {
      ...addVariantSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menambah varian baru pada produk',
      },
    }
  )
  .patch(
    '/variants/:id',
    async ({ user, params, body }) => {
      const { user: authed } = await requireMerchant(user);
      const data = await merchantProductService.updateVariant(authed.id, params.id, {
        label: body.label,
        price: body.price,
        stockQuantity: body.stock_quantity,
        sku: body.sku,
        isActive: body.is_active,
      });
      return ok(data, 'Varian berhasil diperbarui.');
    },
    {
      ...updateVariantSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Mengubah harga satuan, label, atau stok varian',
      },
    }
  )
  .get(
    '/orders',
    async ({ user, query }) => {
      const authed = requireAuth(user);
      const data = await merchantOrderService.getMerchantOrders(authed.id, query.status);
      return ok(data, 'Pesanan toko berhasil dimuat.');
    },
    {
      ...merchantOrderListSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Mengambil daftar pesanan yang masuk ke toko sendiri',
      },
    }
  )
  .post(
    '/orders/:id/accept',
    async ({ user, params }) => {
      const { user: authed } = await requireMerchant(user);
      const result = await merchantOrderService.acceptOrder(authed.id, params.id);
      return ok(result, 'Pesanan telah diterima.');
    },
    {
      ...merchantOrderIdParamSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menerima pesanan masuk (ACCEPTED)',
      },
    }
  )
  .post(
    '/orders/:id/reject',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const result = await merchantOrderService.rejectOrder(authed.id, params.id, body?.reason);
      return ok(result, 'Pesanan telah ditolak dan kuota stok dikembalikan.');
    },
    {
      ...rejectMerchantOrderSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menolak pesanan dan mengembalikan kuota stok',
      },
    }
  )
  .post(
    '/orders/:id/ready-for-pickup',
    async ({ user, params }) => {
      const { user: authed } = await requireMerchant(user);
      const result = await merchantOrderService.readyForPickup(authed.id, params.id);
      return ok(result, 'Status pesanan diubah menjadi siap diambil.');
    },
    {
      ...merchantOrderIdParamSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menandai barang pesanan siap diambil di gerai toko',
      },
    }
  )
  .post(
    '/orders/:id/out-for-delivery',
    async ({ user, params }) => {
      const { user: authed } = await requireMerchant(user);
      const result = await merchantOrderService.outForDelivery(authed.id, params.id);
      return ok(result, 'Status pesanan diubah menjadi sedang diantar.');
    },
    {
      ...merchantOrderIdParamSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menandai barang sedang diantar oleh kurir toko ke lokasi pemesan',
      },
    }
  )
  .post(
    '/orders/:id/mark-paid',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await merchantOrderService.markPaid(authed.id, params.id);
      return ok(result, 'Status pesanan diperbarui menjadi lunas.');
    },
    {
      ...merchantOrderIdParamSchema,
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menandai pelunasan pembayaran tunai COD oleh merchant',
      },
    }
  );
