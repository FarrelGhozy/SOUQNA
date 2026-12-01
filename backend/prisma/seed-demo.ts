import '../src/config/env.js';
import fs from 'node:fs';
import path from 'node:path';
import {
  PrismaClient,
  StoreStatus,
  ProductStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  DeliveryMethod,
  DiscountType,
} from '@prisma/client';
import { env } from '../src/config/env.js';
import { S3StorageDriver, storageService, type StorageFolder } from '../src/services/storage/index.js';
import { clearAllTables, upsertAdminFromEnv } from './seed-admin.js';

const prisma = new PrismaClient();
const FRONTEND_DIR = path.resolve(import.meta.dir, '../../frontend');
const FRONTEND_PUBLIC_DIR = path.join(FRONTEND_DIR, 'public');
const FRONTEND_MOCKS_DIR = path.join(FRONTEND_DIR, 'src/mocks');
const uploadedAssetCache = new Map<string, string>();

function readMockJson<T>(filename: string): T {
  const fullPath = path.join(FRONTEND_MOCKS_DIR, filename);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
}

function detectMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.svg':
      return 'image/svg+xml';
    default:
      return 'application/octet-stream';
  }
}

async function uploadDemoAsset(publicPath: string, folder: StorageFolder): Promise<string> {
  const cached = uploadedAssetCache.get(publicPath);
  if (cached) return cached;

  const cleanRel = publicPath.replace(/^\/+/, '');
  const diskPath = path.join(FRONTEND_PUBLIC_DIR, cleanRel);
  if (!fs.existsSync(diskPath)) {
    console.warn(`⚠️  Aset demo tidak ditemukan di disk (${diskPath}), menggunakan path fallback.`);
    return publicPath;
  }

  const filename = path.basename(diskPath);
  const buffer = await fs.promises.readFile(diskPath);
  const result = await storageService.upload(buffer, {
    folder,
    mimeType: detectMimeType(filename),
    originalFilename: filename,
    key: `${folder}/${filename}`,
  });

  uploadedAssetCache.set(publicPath, result.url);
  return result.url;
}

function mapStoreStatus(status: string): StoreStatus {
  switch (status.toLowerCase()) {
    case 'inactive':
      return StoreStatus.INACTIVE;
    case 'suspended':
      return StoreStatus.SUSPENDED;
    default:
      return StoreStatus.ACTIVE;
  }
}

function mapProductStatus(status: string): ProductStatus {
  switch (status.toLowerCase()) {
    case 'draft':
      return ProductStatus.DRAFT;
    case 'hidden':
      return ProductStatus.HIDDEN;
    case 'suspended':
      return ProductStatus.SUSPENDED;
    default:
      return ProductStatus.PUBLISHED;
  }
}

function mapOrderStatus(status: string): OrderStatus {
  const normalized = status.toLowerCase();
  const table: Record<string, OrderStatus> = {
    created: OrderStatus.CREATED,
    pending_merchant_confirmation: OrderStatus.PENDING_MERCHANT_CONFIRMATION,
    pending_confirmation: OrderStatus.PENDING_MERCHANT_CONFIRMATION,
    accepted: OrderStatus.ACCEPTED,
    ready_for_pickup: OrderStatus.READY_FOR_PICKUP,
    out_for_delivery: OrderStatus.OUT_FOR_DELIVERY,
    received_by_buyer: OrderStatus.RECEIVED_BY_BUYER,
    completed: OrderStatus.COMPLETED,
    cancelled: OrderStatus.CANCELLED,
    rejected: OrderStatus.REJECTED,
  };
  return table[normalized] ?? OrderStatus.CREATED;
}

function mapDeliveryMethod(method: string): DeliveryMethod {
  return method.toLowerCase() === 'merchant_delivery'
    ? DeliveryMethod.MERCHANT_DELIVERY
    : DeliveryMethod.PICKUP;
}

function mapPaymentStatus(status: string): PaymentStatus {
  return status.toLowerCase() === 'paid' ? PaymentStatus.PAID : PaymentStatus.UNPAID;
}

function mapDiscountType(type: string): DiscountType {
  return type.toLowerCase() === 'percentage'
    ? DiscountType.PERCENTAGE
    : DiscountType.FIXED_AMOUNT;
}

async function main() {
  console.log(`🌱 Starting SOUQNA DEMO database seed (storage: S3 bucket=${env.S3_BUCKET})...`);

  if (storageService instanceof S3StorageDriver) {
    await storageService.ensurePublicReadAndCors();
  }

  // 1. Clean existing records in correct relation order
  await clearAllTables(prisma);

  const defaultPasswordHash = await Bun.password.hash('password123', {
    algorithm: 'argon2id',
    memoryCost: 65536,
    timeCost: 3,
  });

  // 2. Seed Admin (.env) + Demo Users & Profiles (6 merchant UNIDA + 1 buyer)
  console.log('👤 Seeding admin (.env) & demo users...');
  const adminAvatarUrl = await uploadDemoAsset('/images/avatars/avatar-lecturer-m.svg', 'avatars');
  await upsertAdminFromEnv(prisma, adminAvatarUrl);

  const demoUsers = [
    {
      id: 'user-merchant-1',
      email: 'siti@kantin.id',
      fullName: 'Siti Kantin',
      avatarUrl: '/images/avatars/avatar-student-f1.svg',
      phone: '081234567891',
      defaultLocation: 'Area Kantin Kampus UNIDA Siman',
    },
    {
      id: 'user-merchant-2',
      email: 'unidamart@souqna.id',
      fullName: 'Pengelola UNIDA Mart',
      avatarUrl: '/images/avatars/avatar-student-f2.svg',
      phone: '081234567892',
      defaultLocation: 'Area UNIDA Minimarket, Kampus Siman',
    },
    {
      id: 'user-merchant-3',
      email: 'press@souqna.id',
      fullName: 'Admin UNIDA Gontor Press',
      avatarUrl: '/images/avatars/avatar-student-m2.svg',
      phone: '081234567893',
      defaultLocation: 'Kantor UNIDA Gontor Press, Kampus Siman',
    },
    {
      id: 'user-merchant-4',
      email: 'merchant4@souqna.id',
      fullName: 'Pengelola UEC Merchandise',
      avatarUrl: '/images/avatars/avatar-staff-f.svg',
      phone: '081234567894',
      defaultLocation: 'Lobby Gedung Utama UNIDA Siman',
    },
    {
      id: 'user-merchant-5',
      email: 'laundry@souqna.id',
      fullName: 'Petugas U3 Laundry UNIDA',
      avatarUrl: '/images/avatars/avatar-student-f1.svg',
      phone: '081234567896',
      defaultLocation: 'Konter U3 Laundry, Kampus Pusat UNIDA Siman',
    },
    {
      id: 'user-merchant-6',
      email: 'barber@souqna.id',
      fullName: 'Kapster Barbershop U3',
      avatarUrl: '/images/avatars/avatar-student-m2.svg',
      phone: '081234567897',
      defaultLocation: 'Gerai Barbershop U3, Kampus Pusat UNIDA Siman',
    },
    {
      id: 'user-buyer-1',
      email: 'budi@kampus.ac.id',
      fullName: 'Budi Pembeli',
      avatarUrl: '/images/avatars/avatar-student-m1.svg',
      phone: '081234567895',
      defaultLocation: 'Asrama Al-Farabi Kamar 204',
    },
  ];

  for (const u of demoUsers) {
    const uploadedAvatar = await uploadDemoAsset(u.avatarUrl, 'avatars');
    await prisma.user.create({
      data: {
        id: u.id,
        email: u.email,
        passwordHash: defaultPasswordHash,
        profile: {
          create: {
            fullName: u.fullName,
            avatarUrl: uploadedAvatar,
            phone: u.phone,
            defaultLocation: u.defaultLocation,
          },
        },
      },
    });
  }

  // 3. Seed Categories (parity 100% dengan frontend/src/mocks/categories.json)
  console.log('📂 Seeding categories...');
  const categories = readMockJson<Array<{
    id: string;
    name: string;
    slug: string;
    description: string;
    is_active: boolean;
  }>>('categories.json');

  for (const cat of categories) {
    await prisma.category.create({
      data: {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        isActive: cat.is_active,
      },
    });
  }

  // 4. Seed Stores (unit usaha resmi UNIDA Gontor dari souqna_unida_stores.json)
  console.log('🏪 Seeding UNIDA Gontor stores...');
  const stores = readMockJson<Array<{
    id: string;
    owner_id: string;
    name: string;
    slug: string;
    description: string;
    pickup_location: string;
    delivery_available: boolean;
    delivery_fee: number;
    status: string;
  }>>('stores.json');

  for (const st of stores) {
    await prisma.store.create({
      data: {
        id: st.id,
        ownerId: st.owner_id,
        name: st.name,
        slug: st.slug,
        description: st.description,
        pickupLocation: st.pickup_location,
        deliveryAvailable: st.delivery_available,
        deliveryFee: st.delivery_fee,
        status: mapStoreStatus(st.status),
      },
    });
  }

  // 5. Seed Products, Variants & Upload Images to S3
  console.log('📦 Seeding 33 products, variants & uploading images to S3...');
  const products = readMockJson<Array<{
    id: string;
    store_id: string;
    category_id: string;
    name: string;
    slug: string;
    description: string;
    status: string;
    image_url: string;
    variants: Array<{
      id: string;
      label: string;
      options: Record<string, string>;
      price: number;
      stock_quantity: number;
      is_active: boolean;
    }>;
  }>>('products.json');

  for (const p of products) {
    const uploadedImageUrl = await uploadDemoAsset(p.image_url, 'products');
    await prisma.product.create({
      data: {
        id: p.id,
        storeId: p.store_id,
        categoryId: p.category_id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        status: mapProductStatus(p.status),
        images: {
          create: {
            imageUrl: uploadedImageUrl,
            sortOrder: 0,
          },
        },
        variants: {
          create: p.variants.map((v) => ({
            id: v.id,
            label: v.label,
            optionsJson: JSON.stringify(v.options),
            price: v.price,
            stockQuantity: v.stock_quantity,
            isActive: v.is_active,
          })),
        },
      },
    });
  }

  // 6. Seed Vouchers
  console.log('🎟️ Seeding vouchers...');
  const vouchers = readMockJson<Array<{
    id: string;
    code: string;
    description: string;
    discount_type: string;
    discount_value: number;
    minimum_subtotal: number;
    starts_at: string;
    ends_at: string;
    is_active: boolean;
  }>>('vouchers.json');

  await prisma.voucher.createMany({
    data: vouchers.map((v) => ({
      id: v.id,
      code: v.code,
      description: v.description,
      discountType: mapDiscountType(v.discount_type),
      discountValue: v.discount_value,
      minimumSubtotal: v.minimum_subtotal,
      startsAt: new Date(v.starts_at),
      endsAt: new Date(v.ends_at),
      isActive: v.is_active,
    })),
  });

  // 7. Seed Extras (Cart, Checkouts, Orders, Items, Reviews, Wishlist, Chat)
  const extras = readMockJson<{
    initial_cart: Array<{ id: string; user_id: string; product_variant_id: string; quantity: number }>;
    checkouts: Array<{
      id: string;
      buyer_id: string;
      checkout_code: string;
      subtotal: number;
      discount_total: number;
      grand_total: number;
      relative_minutes: number;
    }>;
    orders: Array<{
      id: string;
      checkout_id: string;
      store_id: string;
      buyer_id: string;
      status: string;
      payment_status: string;
      delivery_method: string;
      delivery_fee: number;
      subtotal: number;
      discount_amount: number;
      grand_total: number;
      buyer_note?: string;
      relative_minutes: number;
      history: Array<{ from: string; to: string; note?: string }>;
    }>;
    order_items: Array<{
      id: string;
      order_id: string;
      product_id: string;
      product_variant_id: string;
      product_name_snapshot: string;
      variant_options_snapshot: string;
      unit_price_snapshot: number;
      quantity: number;
      line_total: number;
    }>;
    wishlist: Array<{ id: string; user_id: string; product_id: string }>;
    conversations: Array<{ id: string; buyer_id: string; store_id: string }>;
    messages: Array<{ id: string; conversation_id: string; sender_id: string; body: string; relative_minutes: number }>;
    reviews: Array<{ id: string; order_item_id: string; product_id: string; buyer_id: string; rating: number; review_text: string }>;
  }>('extras.json');

  const now = Date.now();
  const relDate = (minutes: number) => new Date(now + minutes * 60_000);

  console.log('🛒 Seeding cart items...');
  await prisma.cartItem.createMany({
    data: extras.initial_cart.map((c) => ({
      id: c.id,
      userId: c.user_id,
      productVariantId: c.product_variant_id,
      quantity: c.quantity,
    })),
  });

  console.log('📝 Seeding checkouts, orders & reviews...');
  for (const co of extras.checkouts) {
    const coOrders = extras.orders.filter((o) => o.checkout_id === co.id);
    await prisma.checkout.create({
      data: {
        id: co.id,
        buyerId: co.buyer_id,
        checkoutCode: co.checkout_code,
        subtotal: co.subtotal,
        discountTotal: co.discount_total,
        grandTotal: co.grand_total,
        createdAt: relDate(co.relative_minutes),
        orders: {
          create: coOrders.map((ord) => {
            const items = extras.order_items.filter((oi) => oi.order_id === ord.id);
            const storeInfo = stores.find((s) => s.id === ord.store_id);
            return {
              id: ord.id,
              storeId: ord.store_id,
              buyerId: ord.buyer_id,
              status: mapOrderStatus(ord.status),
              paymentMethod: PaymentMethod.COD,
              paymentStatus: mapPaymentStatus(ord.payment_status),
              deliveryMethod: mapDeliveryMethod(ord.delivery_method),
              deliveryFee: ord.delivery_fee,
              buyerNameSnapshot: 'Budi Pembeli',
              buyerPhoneSnapshot: '081234567895',
              buyerLocationSnapshot: 'Asrama Al-Farabi Kamar 204',
              handoverLocationSnapshot:
                ord.delivery_method === 'merchant_delivery'
                  ? 'Asrama Al-Farabi Kamar 204'
                  : storeInfo?.pickup_location ?? 'Gerai Toko UNIDA Siman',
              buyerNote: ord.buyer_note ?? null,
              subtotal: ord.subtotal,
              discountAmount: ord.discount_amount,
              grandTotal: ord.grand_total,
              createdAt: relDate(ord.relative_minutes),
              items: {
                create: items.map((oi) => ({
                  id: oi.id,
                  productId: oi.product_id,
                  productVariantId: oi.product_variant_id,
                  productNameSnapshot: oi.product_name_snapshot,
                  variantLabelSnapshot: oi.variant_options_snapshot,
                  unitPriceSnapshot: oi.unit_price_snapshot,
                  quantity: oi.quantity,
                  lineTotal: oi.line_total,
                })),
              },
              statusHistory: {
                create: ord.history.map((h) => ({
                  fromStatus: mapOrderStatus(h.from),
                  toStatus: mapOrderStatus(h.to),
                  note: h.note ?? null,
                })),
              },
            };
          }),
        },
      },
    });
  }

  for (const rev of extras.reviews) {
    await prisma.review.create({
      data: {
        id: rev.id,
        orderItemId: rev.order_item_id,
        productId: rev.product_id,
        buyerId: rev.buyer_id,
        rating: rev.rating,
        reviewText: rev.review_text,
      },
    });
  }

  console.log('❤️ Seeding wishlist...');
  for (const w of extras.wishlist) {
    await prisma.wishlistItem.create({
      data: {
        id: w.id,
        userId: w.user_id,
        productId: w.product_id,
      },
    });
  }

  console.log('💬 Seeding chat conversations...');
  for (const conv of extras.conversations) {
    const msgs = extras.messages.filter((m) => m.conversation_id === conv.id);
    await prisma.conversation.create({
      data: {
        id: conv.id,
        buyerId: conv.buyer_id,
        storeId: conv.store_id,
        messages: {
          create: msgs.map((m) => ({
            id: m.id,
            senderId: m.sender_id,
            body: m.body,
            createdAt: relDate(m.relative_minutes),
          })),
        },
      },
    });
  }

  console.log(`✅ SOUQNA UNIDA demo database seeded successfully (${stores.length} stores, ${products.length} products)!`);
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
