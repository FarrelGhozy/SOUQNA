import '../src/config/env.js';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient, StoreStatus, ProductStatus, OrderStatus, PaymentMethod, PaymentStatus, DeliveryMethod, DiscountType } from '@prisma/client';
import { env } from '../src/config/env.js';
import { storageService, type StorageFolder } from '../src/services/storage/index.js';
import { clearAllTables, upsertAdminFromEnv } from './seed-admin.js';

const prisma = new PrismaClient();
const FRONTEND_PUBLIC_DIR = path.resolve(import.meta.dir, '../../frontend/public');
const uploadedAssetCache = new Map<string, string>();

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

async function main() {
  console.log(`🌱 Starting SOUQNA DEMO database seed (storage: S3 bucket=${env.S3_BUCKET})...`);

  // 1. Clean existing records in correct relation order
  await clearAllTables(prisma);

  // Hash demo password using native Bun.password Argon2id
  const defaultPasswordHash = await Bun.password.hash('password123', {
    algorithm: 'argon2id',
    memoryCost: 65536,
    timeCost: 3,
  });

  // 2. Seed Admin dari .env + Demo Users & Profiles
  console.log('👤 Seeding admin (.env) & demo users...');
  const adminAvatarUrl = await uploadDemoAsset('/images/avatars/avatar-lecturer-m.svg', 'avatars');
  await upsertAdminFromEnv(prisma, adminAvatarUrl);

  const usersData = [
    {
      id: 'user-merchant-1',
      email: 'siti@kantin.id',
      fullName: 'Siti Kantin',
      avatarUrl: '/images/avatars/avatar-student-f1.svg',
      phone: '081234567891',
      defaultLocation: 'Kantin Utama Kampus Siman',
    },
    {
      id: 'user-merchant-2',
      email: 'merchant2@souqna.id',
      fullName: 'Aisyah Fashion',
      avatarUrl: '/images/avatars/avatar-student-f2.svg',
      phone: '081234567892',
      defaultLocation: 'Ruko Mahasiswi',
    },
    {
      id: 'user-merchant-3',
      email: 'merchant3@souqna.id',
      fullName: 'Rizky Print',
      avatarUrl: '/images/avatars/avatar-student-m2.svg',
      phone: '081234567893',
      defaultLocation: 'Perpustakaan Lt. 1',
    },
    {
      id: 'user-merchant-4',
      email: 'merchant4@souqna.id',
      fullName: 'Doni Gadget',
      avatarUrl: '/images/avatars/avatar-staff-f.svg',
      phone: '081234567894',
      defaultLocation: 'Gedung Terpadu',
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

  for (const u of usersData) {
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

  // 3. Seed Categories (6 kategori parity)
  console.log('📂 Seeding categories...');
  const categoriesData = [
    { id: 'cat-01', name: 'Makanan & Minuman', slug: 'makanan-minuman', description: 'Jajanan kampus dan katering UMKM' },
    { id: 'cat-02', name: 'Fashion', slug: 'fashion', description: 'Pakaian, hijab, aksesoris' },
    { id: 'cat-03', name: 'Elektronik & Aksesoris', slug: 'elektronik', description: 'Aksesoris HP, laptop, lampu' },
    { id: 'cat-04', name: 'Alat Tulis & Buku', slug: 'atk-buku', description: 'Fotokopi, print, buku kuliah' },
    { id: 'cat-05', name: 'Kesehatan & Kecantikan', slug: 'kesehatan', description: 'Skincare, herbal, vitamin' },
    { id: 'cat-06', name: 'Jasa & Lainnya', slug: 'jasa', description: 'Laundry, servis, desain' },
  ];

  for (const cat of categoriesData) {
    await prisma.category.create({
      data: {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        isActive: true,
      },
    });
  }

  // 4. Seed Stores (4 stores parity)
  console.log('🏪 Seeding stores...');
  const storesData = [
    {
      id: 'store-01',
      ownerId: 'user-merchant-1',
      name: 'Kantin Berkah Jaya',
      slug: 'kantin-berkah-jaya',
      description: 'Jajanan dan katering harian kampus.',
      pickupLocation: 'Kantin Lt.1 Blok A',
      deliveryAvailable: true,
      deliveryFee: 5000,
      status: StoreStatus.ACTIVE,
    },
    {
      id: 'store-02',
      ownerId: 'user-merchant-2',
      name: 'Hijab Nusa',
      slug: 'hijab-nusa',
      description: 'Hijab dan fashion muslimah.',
      pickupLocation: 'Ruko Kampus No.3',
      deliveryAvailable: true,
      deliveryFee: 7000,
      status: StoreStatus.ACTIVE,
    },
    {
      id: 'store-03',
      ownerId: 'user-merchant-3',
      name: 'PrintQu Cepat',
      slug: 'printqu-cepat',
      description: 'Print, jilid, dan ATK.',
      pickupLocation: 'Perpustakaan Lt.1',
      deliveryAvailable: false,
      deliveryFee: 0,
      status: StoreStatus.ACTIVE,
    },
    {
      id: 'store-04',
      ownerId: 'user-merchant-4',
      name: 'Gadget Corner',
      slug: 'gadget-corner',
      description: 'Penyedia aksesoris gadget kampus. Sedang tutup sementara.',
      pickupLocation: '-',
      deliveryAvailable: false,
      deliveryFee: 0,
      status: StoreStatus.INACTIVE,
    },
  ];

  for (const st of storesData) {
    await prisma.store.create({
      data: {
        id: st.id,
        ownerId: st.ownerId,
        name: st.name,
        slug: st.slug,
        description: st.description,
        pickupLocation: st.pickupLocation,
        deliveryAvailable: st.deliveryAvailable,
        deliveryFee: st.deliveryFee,
        status: st.status,
      },
    });
  }

  // 5. Seed Products & Variants (20 products, 27 variants)
  console.log('📦 Seeding products & variants...');
  const productsData = [
    {
      id: 'prod-01', storeId: 'store-01', categoryId: 'cat-01', name: 'Ayam Geprek Sambal Bawang', slug: 'ayam-geprek',
      description: 'Ayam geprek + nasi + es teh. Level 1-5.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/ayam-geprek.jpg',
      variants: [
        { id: 'var-01a', label: 'Level 1 + Es Teh', options: { level: '1' }, price: 12000, stock: 20 },
        { id: 'var-01b', label: 'Level 5 + Es Teh', options: { level: '5' }, price: 13000, stock: 0 },
      ],
    },
    {
      id: 'prod-02', storeId: 'store-01', categoryId: 'cat-01', name: 'Kopi Susu Gula Aren 500ml', slug: 'kopi-susu-aren',
      description: 'Kopi susu kekinian kampus.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/kopi-susu-aren.jpg',
      variants: [
        { id: 'var-02a', label: 'Less Sugar', options: { gula: 'sedikit' }, price: 10000, stock: 30 },
        { id: 'var-02b', label: 'Normal', options: { gula: 'normal' }, price: 10000, stock: 25 },
      ],
    },
    {
      id: 'prod-03', storeId: 'store-01', categoryId: 'cat-01', name: 'Rice Bowl Telur Balado', slug: 'rice-bowl-telur',
      description: 'Rice bowl hemat anak kos.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/rice-bowl-telur.jpg',
      variants: [{ id: 'var-03a', label: 'Reguler', options: { porsi: 'reguler' }, price: 8000, stock: 15 }],
    },
    {
      id: 'prod-04', storeId: 'store-02', categoryId: 'cat-02', name: 'Hijab Voal Premium', slug: 'hijab-voal',
      description: 'Voal anti gerah, banyak warna.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/hijab-voal.jpg',
      variants: [
        { id: 'var-04a', label: 'Hitam', options: { warna: 'Hitam' }, price: 35000, stock: 12 },
        { id: 'var-04b', label: 'Cream', options: { warna: 'Cream' }, price: 35000, stock: 8 },
      ],
    },
    {
      id: 'prod-05', storeId: 'store-02', categoryId: 'cat-02', name: 'Kemeja Flanel Kotak', slug: 'kemeja-flanel',
      description: 'Flanel tebal, size M-XL.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/kemeja-flanel.jpg',
      variants: [
        { id: 'var-05a', label: 'M', options: { size: 'M' }, price: 75000, stock: 5 },
        { id: 'var-05b', label: 'XL', options: { size: 'XL' }, price: 80000, stock: 3 },
      ],
    },
    {
      id: 'prod-06', storeId: 'store-02', categoryId: 'cat-02', name: 'Tote Bag Kanvas Sablon', slug: 'tote-bag',
      description: 'Tote bag sablon komunitas.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/tote-bag.jpg',
      variants: [{ id: 'var-06a', label: 'Natural', options: { warna: 'Natural' }, price: 25000, stock: 40 }],
    },
    {
      id: 'prod-07', storeId: 'store-03', categoryId: 'cat-04', name: 'Print A4 Hitam Putih (per lbr)', slug: 'print-a4',
      description: 'Print cepat, min 5 lembar.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/print-a4.jpg',
      variants: [{ id: 'var-07a', label: 'HVS 70gr', options: { kertas: 'HVS' }, price: 500, stock: 1000 }],
    },
    {
      id: 'prod-08', storeId: 'store-03', categoryId: 'cat-04', name: 'Jilid Softcover Skripsi', slug: 'jilid-skripsi',
      description: 'Jilid + cover elegan.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/jilid-skripsi.jpg',
      variants: [{ id: 'var-08a', label: 'Standar', options: { tipe: 'standar' }, price: 25000, stock: 50 }],
    },
    {
      id: 'prod-09', storeId: 'store-03', categoryId: 'cat-03', name: 'Kabel Data Type-C 1m', slug: 'kabel-typec',
      description: 'Fast charging 3A.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/kabel-typec.jpg',
      variants: [{ id: 'var-09a', label: 'Putih', options: { warna: 'Putih' }, price: 15000, stock: 0 }],
    },
    {
      id: 'prod-10', storeId: 'store-01', categoryId: 'cat-01', name: 'Pisang Coklat Lumer', slug: 'pisang-coklat',
      description: 'Jajanan sore favorit.', status: ProductStatus.HIDDEN, imageUrl: '/images/products/pisang-coklat.jpg',
      variants: [{ id: 'var-10a', label: 'Isi 5', options: { isi: '5' }, price: 10000, stock: 10 }],
    },
    {
      id: 'prod-11', storeId: 'store-01', categoryId: 'cat-01', name: 'Es Teh Manis Jumbo', slug: 'es-teh-jumbo',
      description: 'Es teh gula batu, gelas jumbo.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/es-teh-jumbo.jpg',
      variants: [
        { id: 'var-11a', label: 'Manis', options: { rasa: 'manis' }, price: 3500, stock: 100 },
        { id: 'var-11b', label: 'Tawar', options: { rasa: 'tawar' }, price: 3000, stock: 80 },
      ],
    },
    {
      id: 'prod-12', storeId: 'store-02', categoryId: 'cat-05', name: 'Sunscreen Tone Up SPF50', slug: 'sunscreen-spf50',
      description: 'Sunscreen ringan untuk aktivitas kampus.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/sunscreen-spf50.jpg',
      variants: [{ id: 'var-12a', label: '30ml', options: { ukuran: '30ml' }, price: 45000, stock: 20 }],
    },
    {
      id: 'prod-13', storeId: 'store-02', categoryId: 'cat-05', name: 'Lip Tint Mini', slug: 'lip-tint-mini',
      description: 'Lip tint travel size, 2 shade.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/lip-tint-mini.jpg',
      variants: [
        { id: 'var-13a', label: 'Cherry', options: { shade: 'cherry' }, price: 28000, stock: 14 },
        { id: 'var-13b', label: 'Peach', options: { shade: 'peach' }, price: 28000, stock: 0 },
      ],
    },
    {
      id: 'prod-14', storeId: 'store-03', categoryId: 'cat-06', name: 'Jasa Cuci Sepatu Express', slug: 'cuci-sepatu',
      description: 'Cuci sepatu 1 hari jadi, area kampus.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/cuci-sepatu.jpg',
      variants: [{ id: 'var-14a', label: 'Reguler', options: { paket: 'reguler' }, price: 20000, stock: 30 }],
    },
    {
      id: 'prod-15', storeId: 'store-03', categoryId: 'cat-06', name: 'Jasa Desain Poster', slug: 'desain-poster',
      description: 'Desain poster acara/organisasi, revisi 2x.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/desain-poster.jpg',
      variants: [{ id: 'var-15a', label: '1 Desain', options: { paket: '1-desain' }, price: 50000, stock: 10 }],
    },
    {
      id: 'prod-16', storeId: 'store-01', categoryId: 'cat-01', name: 'Nasi Goreng Mawut', slug: 'nasgor-mawut',
      description: 'Nasgor + mi lezat, porsi jumbo khas kantin.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/nasgor-mawut.jpg',
      variants: [
        { id: 'var-16a', label: 'Original', options: { level: 'ori' }, price: 13000, stock: 0 },
        { id: 'var-16b', label: 'Pedas', options: { level: 'pedas' }, price: 14000, stock: 0 },
      ],
    },
    {
      id: 'prod-17', storeId: 'store-02', categoryId: 'cat-02', name: 'Celana Kulot Linen', slug: 'kulot-linen',
      description: 'Kulot linen adem, all size.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/kulot-linen.jpg',
      variants: [{ id: 'var-17a', label: 'All Size', options: { size: 'all' }, price: 65000, stock: 7 }],
    },
    {
      id: 'prod-18', storeId: 'store-04', categoryId: 'cat-03', name: 'Powerbank 10000mAh', slug: 'powerbank-10k',
      description: 'Powerbank 10000mAh dual output fast charging.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/powerbank-10k.jpg',
      variants: [{ id: 'var-18a', label: 'Hitam', options: { warna: 'hitam' }, price: 120000, stock: 5 }],
    },
    {
      id: 'prod-19', storeId: 'store-03', categoryId: 'cat-03', name: 'Mouse Wireless Silent', slug: 'mouse-silent',
      description: 'Mouse silent untuk ruang baca.', status: ProductStatus.PUBLISHED, imageUrl: '/images/products/mouse-silent.jpg',
      variants: [{ id: 'var-19a', label: 'Hitam', options: { warna: 'hitam' }, price: 85000, stock: 9 }],
    },
    {
      id: 'prod-20', storeId: 'store-02', categoryId: 'cat-02', name: 'Inner Hijab Ciput Rajut', slug: 'inner-ciput',
      description: 'Inner hijab ciput rajut elastis dan nyaman seharian.', status: ProductStatus.SUSPENDED, imageUrl: '/images/products/ciput-rajut.jpg',
      variants: [{ id: 'var-20a', label: 'Hitam', options: { warna: 'hitam' }, price: 15000, stock: 25 }],
    },
  ];

  for (const p of productsData) {
    const uploadedProductImage = await uploadDemoAsset(p.imageUrl, 'products');
    const product = await prisma.product.create({
      data: {
        id: p.id,
        storeId: p.storeId,
        categoryId: p.categoryId,
        name: p.name,
        slug: p.slug,
        description: p.description,
        status: p.status,
        images: {
          create: {
            imageUrl: uploadedProductImage,
            sortOrder: 0,
          },
        },
      },
    });

    for (const v of p.variants) {
      await prisma.productVariant.create({
        data: {
          id: v.id,
          productId: product.id,
          label: v.label,
          optionsJson: JSON.stringify(v.options),
          price: v.price,
          stockQuantity: v.stock,
          isActive: true,
        },
      });
    }
  }

  // 6. Seed Vouchers
  console.log('🎟️ Seeding vouchers...');
  await prisma.voucher.createMany({
    data: [
      {
        id: 'v-1',
        code: 'HEMAT5K',
        description: 'Potongan 5rb min belanja 30rb',
        discountType: DiscountType.FIXED_AMOUNT,
        discountValue: 5000,
        minimumSubtotal: 30000,
        startsAt: new Date(Date.now() - 86400000),
        endsAt: new Date(Date.now() + 86400000 * 30),
        isActive: true,
      },
      {
        id: 'v-2',
        code: 'KADALUARSA',
        description: 'Contoh expired',
        discountType: DiscountType.FIXED_AMOUNT,
        discountValue: 10000,
        minimumSubtotal: 0,
        startsAt: new Date(Date.now() - 86400000 * 30),
        endsAt: new Date(Date.now() - 86400000),
        isActive: true,
      },
    ],
  });

  // 7. Seed Initial Cart Items
  console.log('🛒 Seeding cart items...');
  await prisma.cartItem.createMany({
    data: [
      { id: 'cart-1', userId: 'user-buyer-1', productVariantId: 'var-01a', quantity: 2 },
      { id: 'cart-2', userId: 'user-buyer-1', productVariantId: 'var-04a', quantity: 1 },
    ],
  });

  // 8. Seed Initial Sample Checkout & Orders (Multi-toko split)
  console.log('📝 Seeding checkout and orders...');
  await prisma.checkout.create({
    data: {
      id: 'co-01',
      buyerId: 'user-buyer-1',
      checkoutCode: 'SQN-2026-0001',
      subtotal: 59000,
      discountTotal: 5000,
      grandTotal: 61000,
      redemption: {
        create: {
          voucherId: 'v-1',
          userId: 'user-buyer-1',
          discountAmount: 5000,
        },
      },
      orders: {
        create: [
          {
            id: 'ord-01',
            storeId: 'store-01',
            buyerId: 'user-buyer-1',
            status: OrderStatus.OUT_FOR_DELIVERY,
            paymentMethod: PaymentMethod.COD,
            paymentStatus: PaymentStatus.UNPAID,
            deliveryMethod: DeliveryMethod.MERCHANT_DELIVERY,
            deliveryFee: 5000,
            subtotal: 24000,
            discountAmount: 2000,
            grandTotal: 27000,
            buyerNameSnapshot: 'Budi Pembeli',
            buyerPhoneSnapshot: '081234567895',
            buyerLocationSnapshot: 'Asrama Al-Farabi Kamar 204',
            handoverLocationSnapshot: 'Asrama Al-Farabi Lobby',
            buyerNote: 'Titip di pos security jika belum di tempat',
            items: {
              create: [
                {
                  id: 'oi-02',
                  productId: 'prod-01',
                  productVariantId: 'var-01a',
                  productNameSnapshot: 'Ayam Geprek Sambal Bawang',
                  variantLabelSnapshot: 'Level 1 + Es Teh',
                  unitPriceSnapshot: 12000,
                  quantity: 2,
                  lineTotal: 24000,
                },
              ],
            },
            statusHistory: {
              create: [
                {
                  fromStatus: OrderStatus.PENDING_MERCHANT_CONFIRMATION,
                  toStatus: OrderStatus.ACCEPTED,
                  note: 'Pesanan diterima oleh merchant',
                },
                {
                  fromStatus: OrderStatus.ACCEPTED,
                  toStatus: OrderStatus.OUT_FOR_DELIVERY,
                  note: 'Sedang diantar ke asrama',
                },
              ],
            },
          },
          {
            id: 'ord-02',
            storeId: 'store-02',
            buyerId: 'user-buyer-1',
            status: OrderStatus.ACCEPTED,
            paymentMethod: PaymentMethod.COD,
            paymentStatus: PaymentStatus.UNPAID,
            deliveryMethod: DeliveryMethod.PICKUP,
            deliveryFee: 0,
            subtotal: 35000,
            discountAmount: 3000,
            grandTotal: 32000,
            buyerNameSnapshot: 'Budi Pembeli',
            buyerPhoneSnapshot: '081234567895',
            buyerLocationSnapshot: 'Asrama Al-Farabi Kamar 204',
            handoverLocationSnapshot: 'Ruko Kampus No.3',
            buyerNote: 'Ambil jam 4 sore',
            items: {
              create: [
                {
                  id: 'oi-03',
                  productId: 'prod-04',
                  productVariantId: 'var-04a',
                  productNameSnapshot: 'Hijab Voal Premium',
                  variantLabelSnapshot: 'Hitam',
                  unitPriceSnapshot: 35000,
                  quantity: 1,
                  lineTotal: 35000,
                },
              ],
            },
          },
          {
            id: 'ord-03',
            storeId: 'store-03',
            buyerId: 'user-buyer-1',
            status: OrderStatus.COMPLETED,
            paymentMethod: PaymentMethod.COD,
            paymentStatus: PaymentStatus.PAID,
            deliveryMethod: DeliveryMethod.PICKUP,
            deliveryFee: 0,
            subtotal: 25000,
            discountAmount: 0,
            grandTotal: 25000,
            buyerNameSnapshot: 'Budi Pembeli',
            buyerPhoneSnapshot: '081234567895',
            buyerLocationSnapshot: 'Asrama Al-Farabi Kamar 204',
            handoverLocationSnapshot: 'Perpustakaan Lt.1',
            items: {
              create: [
                {
                  id: 'oi-01',
                  productId: 'prod-08',
                  productVariantId: 'var-08a',
                  productNameSnapshot: 'Jilid Softcover Skripsi',
                  variantLabelSnapshot: 'Standar',
                  unitPriceSnapshot: 25000,
                  quantity: 1,
                  lineTotal: 25000,
                  review: {
                    create: {
                      id: 'r-1',
                      productId: 'prod-08',
                      buyerId: 'user-buyer-1',
                      rating: 5,
                      reviewText: 'Jilid rapi, cepat!',
                      displayNameSnapshot: 'Budi Pembeli',
                    },
                  },
                },
              ],
            },
          },
        ],
      },
    },
  });

  // 9. Seed Wishlist
  console.log('❤️ Seeding wishlist...');
  await prisma.wishlistItem.create({
    data: {
      id: 'w-1',
      userId: 'user-buyer-1',
      productId: 'prod-04',
    },
  });

  // 10. Seed Chat Conversations & Messages
  console.log('💬 Seeding chat conversations...');
  const now = Date.now();
  await prisma.conversation.create({
    data: {
      id: 'conv-01',
      buyerId: 'user-buyer-1',
      storeId: 'store-01',
      messages: {
        create: [
          {
            id: 'm-1',
            senderId: 'user-buyer-1',
            body: 'Kak, geprek level 1 masih ada?',
            createdAt: new Date(now - 86400000 * 1),
          },
          {
            id: 'm-2',
            senderId: 'user-merchant-1',
            body: 'Ada kak, ready. Mau diantar atau ambil?',
            createdAt: new Date(now - 86400000 * 1 + 60000),
          },
          {
            id: 'm-3',
            senderId: 'user-buyer-1',
            body: 'Pesanan minggu lalu sudah diterima ya kak, terima kasih!',
            createdAt: new Date(now - 86400000 * 8), // > 7 hari (contoh ter-purge)
          },
        ],
      },
    },
  });

  console.log('✅ SOUQNA database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
