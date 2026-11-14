import { OrderStatus } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { AppError } from '../../utils/response.js';

export class ExtraService {
  // ==========================================
  // 1. WISHLIST
  // ==========================================
  async getWishlist(userId: string) {
    const items = await prisma.wishlistItem.findMany({
      where: { userId },
      include: {
        product: {
          include: {
            store: {
              select: { id: true, name: true, slug: true, pickupLocation: true },
            },
            images: {
              orderBy: { sortOrder: 'asc' },
              take: 1,
            },
            variants: {
              where: { isActive: true },
              orderBy: { price: 'asc' },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return items.map((w) => {
      const p = w.product;
      const minPrice = p.variants.length > 0 ? Math.min(...p.variants.map((v) => Number(v.price))) : 0;
      const maxPrice = p.variants.length > 0 ? Math.max(...p.variants.map((v) => Number(v.price))) : 0;

      return {
        id: w.id,
        product: {
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          status: p.status,
          min_price: minPrice,
          max_price: maxPrice,
          store: p.store,
          image_url: p.images[0]?.imageUrl || null,
        },
        created_at: w.createdAt.toISOString(),
      };
    });
  }

  async addToWishlist(userId: string, productId: string) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { store: true },
    });

    if (!product || product.status !== 'PUBLISHED' || !product.store || product.store.status !== 'ACTIVE') {
      throw new AppError(404, 'NOT_FOUND', 'Produk tidak ditemukan atau tidak tersedia.');
    }

    const item = await prisma.wishlistItem.upsert({
      where: {
        userId_productId: {
          userId,
          productId,
        },
      },
      create: {
        userId,
        productId,
      },
      update: {},
    });

    return { id: item.id, product_id: item.productId };
  }

  async removeFromWishlist(userId: string, productId: string) {
    await prisma.wishlistItem.deleteMany({
      where: {
        userId,
        productId,
      },
    });

    return { success: true };
  }

  // ==========================================
  // 2. REVIEW
  // ==========================================
  async createReview(
    userId: string,
    orderItemId: string,
    rating: number,
    reviewText?: string
  ) {
    if (rating < 1 || rating > 5) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Rating harus bernilai 1 hingga 5 bintang.');
    }

    const orderItem = await prisma.orderItem.findUnique({
      where: { id: orderItemId },
      include: {
        order: {
          include: {
            buyer: {
              include: { profile: true },
            },
          },
        },
        review: true,
      },
    });

    if (!orderItem) {
      throw new AppError(404, 'NOT_FOUND', 'Item pesanan tidak ditemukan.');
    }

    if (orderItem.order.buyerId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Hanya pembeli pemesan yang dapat mengulas item ini.');
    }

    if (orderItem.order.status !== OrderStatus.COMPLETED) {
      throw new AppError(
        400,
        'BAD_REQUEST',
        'Ulasan hanya dapat diberikan setelah pesanan berstatus Selesai (COMPLETED).'
      );
    }

    if (orderItem.review) {
      throw new AppError(400, 'BAD_REQUEST', 'Item pesanan ini sudah pernah diulas sebelumnya.');
    }

    const displayName = orderItem.order.buyer?.profile?.fullName || 'Civitas UNIDA';

    const review = await prisma.review.create({
      data: {
        orderItemId,
        productId: orderItem.productId || null,
        buyerId: userId,
        rating,
        reviewText: reviewText?.trim() || null,
        displayNameSnapshot: displayName,
      },
    });

    return {
      id: review.id,
      rating: review.rating,
      review_text: review.reviewText,
      display_name: review.displayNameSnapshot,
    };
  }

  // ==========================================
  // 3. CHAT & CONVERSATIONS (DENGAN PURGE 7 HARI)
  // ==========================================
  async getConversations(userId: string) {
    // Cari toko milik pengguna jika dia penjual
    const userStore = await prisma.store.findUnique({
      where: { ownerId: userId },
    });

    const storeId = userStore?.id;

    // Filter obrolan di mana user adalah pembeli ATAU user adalah pemilik toko
    const conditions: any[] = [{ buyerId: userId }];
    if (storeId) {
      conditions.push({ storeId });
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const conversations = await prisma.conversation.findMany({
      where: { OR: conditions },
      include: {
        buyer: {
          select: {
            id: true,
            email: true,
            profile: true,
          },
        },
        store: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
          },
        },
        messages: {
          where: { createdAt: { gte: sevenDaysAgo } },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return Promise.all(
      conversations.map(async (c) => {
        const isUserBuyer = c.buyerId === userId;
        const latestMsg = c.messages[0];
        const unreadCount = await prisma.message.count({
          where: {
            conversationId: c.id,
            senderId: { not: userId },
            isRead: false,
            createdAt: { gte: sevenDaysAgo },
          },
        });

        return {
          id: c.id,
          is_buyer_view: isUserBuyer,
          unread_count: unreadCount,
          store: {
            id: c.store.id,
            name: c.store.name,
            slug: c.store.slug,
            logo_url: c.store.logoUrl,
          },
          buyer: {
            id: c.buyer.id,
            full_name: c.buyer.profile?.fullName || 'Civitas UNIDA',
            avatar_url: c.buyer.profile?.avatarUrl || null,
          },
          latest_message: latestMsg
            ? {
                body: latestMsg.body,
                sender_id: latestMsg.senderId,
                is_read: latestMsg.isRead,
                created_at: latestMsg.createdAt.toISOString(),
              }
            : {
                body: '(Pesan lampau > 7 hari telah dibersihkan)',
                sender_id: '',
                is_read: true,
                created_at: c.updatedAt.toISOString(),
              },
          updated_at: c.updatedAt.toISOString(),
        };
      })
    );
  }

  async startConversation(initiatorId: string, storeId: string, buyerIdParam?: string) {
    const store = await prisma.store.findUnique({
      where: { id: storeId },
    });

    if (!store) {
      throw new AppError(404, 'NOT_FOUND', 'Gerai toko tidak ditemukan.');
    }

    let buyerId: string;
    if (store.ownerId === initiatorId) {
      // Merchant-initiated conversation
      if (!buyerIdParam) {
        throw new AppError(400, 'BAD_REQUEST', 'ID pembeli wajib disertakan saat merchant memulai obrolan.');
      }
      if (buyerIdParam === initiatorId) {
        throw new AppError(400, 'BAD_REQUEST', 'Anda tidak dapat memulai obrolan dengan akun sendiri.');
      }
      buyerId = buyerIdParam;
    } else {
      // Buyer-initiated conversation
      buyerId = initiatorId;
    }

    const conversation = await prisma.conversation.upsert({
      where: {
        buyerId_storeId: {
          buyerId,
          storeId,
        },
      },
      create: {
        buyerId,
        storeId,
      },
      update: {},
      include: {
        store: true,
      },
    });

    return {
      id: conversation.id,
      store: {
        id: conversation.store.id,
        name: conversation.store.name,
        slug: conversation.store.slug,
      },
    };
  }

  async getMessages(conversationId: string, userId: string) {
    const conv = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { store: true },
    });

    if (!conv) {
      throw new AppError(404, 'NOT_FOUND', 'Obrolan tidak ditemukan.');
    }

    const isParticipant = conv.buyerId === userId || conv.store.ownerId === userId;
    if (!isParticipant) {
      throw new AppError(403, 'FORBIDDEN', 'Akses ditolak: Anda bukan peserta obrolan ini.');
    }

    // Filter otomatis pesan <= 7 hari
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const messages = await prisma.message.findMany({
      where: {
        conversationId,
        createdAt: { gte: sevenDaysAgo },
      },
      orderBy: { createdAt: 'asc' },
    });

    return messages.map((m) => ({
      id: m.id,
      sender_id: m.senderId,
      is_me: m.senderId === userId,
      body: m.body,
      is_read: m.isRead,
      created_at: m.createdAt.toISOString(),
    }));
  }

  async sendMessage(conversationId: string, userId: string, bodyText: string) {
    if (!bodyText.trim() || bodyText.length > 2000) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Pesan tidak boleh kosong dan maksimal 2000 karakter.');
    }

    const conv = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { store: true },
    });

    if (!conv) {
      throw new AppError(404, 'NOT_FOUND', 'Obrolan tidak ditemukan.');
    }

    const isParticipant = conv.buyerId === userId || conv.store.ownerId === userId;
    if (!isParticipant) {
      throw new AppError(403, 'FORBIDDEN', 'Akses ditolak: Anda bukan peserta obrolan ini.');
    }

    const message = await prisma.$transaction(async (tx) => {
      const msg = await tx.message.create({
        data: {
          conversationId,
          senderId: userId,
          body: bodyText.trim(),
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      return msg;
    });

    return {
      id: message.id,
      body: message.body,
      sender_id: message.senderId,
      created_at: message.createdAt.toISOString(),
    };
  }

  async markAsRead(conversationId: string, userId: string) {
    const conv = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { store: true },
    });

    if (!conv) {
      throw new AppError(404, 'NOT_FOUND', 'Obrolan tidak ditemukan.');
    }

    const isParticipant = conv.buyerId === userId || conv.store.ownerId === userId;
    if (!isParticipant) {
      throw new AppError(403, 'FORBIDDEN', 'Akses ditolak: Anda bukan peserta obrolan ini.');
    }

    await prisma.message.updateMany({
      where: {
        conversationId,
        senderId: { not: userId },
        isRead: false,
      },
      data: { isRead: true },
    });

    return { success: true };
  }

  /**
   * Cron/Background task pembersihan pesan chat lebih dari 7 hari
   */
  async purgeOldMessages(): Promise<number> {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const deleteResult = await prisma.message.deleteMany({
      where: {
        createdAt: { lt: sevenDaysAgo },
      },
    });
    return deleteResult.count;
  }
}

export const extraService = new ExtraService();
