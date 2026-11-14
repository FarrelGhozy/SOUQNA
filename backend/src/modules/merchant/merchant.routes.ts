import { Elysia, t } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { merchantService } from './merchant.service.js';
import { ok } from '../../utils/response.js';

export const merchantRoutes = new Elysia({ prefix: '/merchant' })
  .use(authContext)

  // 1. Merchant Store Management
  .get(
    '/store',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await merchantService.getStore(authed.id);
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
      const data = await merchantService.createStore(authed.id, {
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
      body: t.Object({
        name: t.String({ minLength: 2 }),
        description: t.String(),
        pickup_location: t.String({ minLength: 2 }),
        delivery_available: t.Optional(t.Boolean()),
        delivery_fee: t.Optional(t.Number({ minimum: 0 })),
        logo_url: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Mendaftarkan gerai toko baru (1 user = 1 toko)',
      },
    }
  )
  .patch(
    '/store',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const data = await merchantService.updateStore(authed.id, {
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
      body: t.Object({
        name: t.Optional(t.String()),
        description: t.Optional(t.String()),
        pickup_location: t.Optional(t.String()),
        delivery_available: t.Optional(t.Boolean()),
        delivery_fee: t.Optional(t.Number({ minimum: 0 })),
        logo_url: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Memperbarui informasi gerai toko',
      },
    }
  )

  // 2. Merchant Product Management
  .get(
    '/products',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await merchantService.getProducts(authed.id);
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
      const authed = requireAuth(user);
      const data = await merchantService.createProduct(authed.id, {
        categoryId: body.category_id,
        name: body.name,
        description: body.description,
        status: body.status as any,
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
      body: t.Object({
        category_id: t.String(),
        name: t.String({ minLength: 2 }),
        description: t.String(),
        status: t.Optional(t.Union([t.Literal('DRAFT'), t.Literal('PUBLISHED'), t.Literal('HIDDEN')])),
        variants: t.Array(
          t.Object({
            label: t.String(),
            price: t.Number({ minimum: 0 }),
            stock_quantity: t.Number({ minimum: 0 }),
            sku: t.Optional(t.String()),
          })
        ),
        images: t.Optional(
          t.Array(
            t.Object({
              image_url: t.String(),
              sort_order: t.Optional(t.Number()),
            })
          )
        ),
      }),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Membuat produk baru beserta varian awal dan gambar',
      },
    }
  )
  .patch(
    '/products/:id',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const data = await merchantService.updateProduct(authed.id, params.id, {
        categoryId: body.category_id,
        name: body.name,
        description: body.description,
        status: body.status as any,
      });
      return ok(data, 'Produk berhasil diperbarui.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        category_id: t.Optional(t.String()),
        name: t.Optional(t.String()),
        description: t.Optional(t.String()),
        status: t.Optional(t.Union([t.Literal('DRAFT'), t.Literal('PUBLISHED'), t.Literal('HIDDEN')])),
      }),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Memperbarui data produk toko',
      },
    }
  )
  .delete(
    '/products/:id',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await merchantService.deleteProduct(authed.id, params.id);
      return ok(result, result.message);
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menghapus atau menyembunyikan produk',
      },
    }
  )
  .post(
    '/products/:id/variants',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const data = await merchantService.addVariant(authed.id, params.id, {
        label: body.label,
        price: body.price,
        stockQuantity: body.stock_quantity,
        sku: body.sku,
      });
      return ok(data, 'Varian produk berhasil ditambahkan.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        label: t.String(),
        price: t.Number({ minimum: 0 }),
        stock_quantity: t.Number({ minimum: 0 }),
        sku: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menambah varian baru pada produk',
      },
    }
  )
  .patch(
    '/variants/:id',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const data = await merchantService.updateVariant(authed.id, params.id, {
        label: body.label,
        price: body.price,
        stockQuantity: body.stock_quantity,
        sku: body.sku,
        isActive: body.is_active,
      });
      return ok(data, 'Varian berhasil diperbarui.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        label: t.Optional(t.String()),
        price: t.Optional(t.Number({ minimum: 0 })),
        stock_quantity: t.Optional(t.Number({ minimum: 0 })),
        sku: t.Optional(t.String()),
        is_active: t.Optional(t.Boolean()),
      }),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Mengubah harga satuan, label, atau stok varian',
      },
    }
  )

  // 3. Merchant Orders
  .get(
    '/orders',
    async ({ user, query }) => {
      const authed = requireAuth(user);
      const data = await merchantService.getMerchantOrders(authed.id, query.status);
      return ok(data, 'Pesanan toko berhasil dimuat.');
    },
    {
      query: t.Object({
        status: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Mengambil daftar pesanan yang masuk ke toko sendiri',
      },
    }
  )
  .post(
    '/orders/:id/accept',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await merchantService.acceptOrder(authed.id, params.id);
      return ok(result, 'Pesanan telah diterima.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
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
      const result = await merchantService.rejectOrder(authed.id, params.id, body?.reason);
      return ok(result, 'Pesanan telah ditolak dan kuota stok dikembalikan.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Optional(
        t.Object({
          reason: t.Optional(t.String()),
        })
      ),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menolak pesanan dan mengembalikan kuota stok',
      },
    }
  )
  .post(
    '/orders/:id/ready-for-pickup',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await merchantService.readyForPickup(authed.id, params.id);
      return ok(result, 'Status pesanan diubah menjadi siap diambil.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menandai barang pesanan siap diambil di gerai toko',
      },
    }
  )
  .post(
    '/orders/:id/out-for-delivery',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await merchantService.outForDelivery(authed.id, params.id);
      return ok(result, 'Status pesanan diubah menjadi sedang diantar.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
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
      const result = await merchantService.markPaid(authed.id, params.id);
      return ok(result, 'Status pesanan diperbarui menjadi lunas.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Merchant Operations'],
        summary: 'Menandai pelunasan pembayaran tunai COD oleh merchant',
      },
    }
  );
