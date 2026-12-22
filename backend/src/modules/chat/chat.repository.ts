import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';

export const chatRepository = {
  findStoreByOwnerId(ownerId: string) {
    return prisma.store.findUnique({
      where: { ownerId },
    });
  },

  findStoreById(storeId: string) {
    return prisma.store.findUnique({
      where: { id: storeId },
    });
  },

  findUserConversations(conditions: Prisma.ConversationWhereInput[], since: Date) {
    return prisma.conversation.findMany({
      where: { OR: conditions },
      include: {
        buyer: {
          select: {
            id: true,
            email: true,
            name: true,
            image: true,
            profile: true,
          },
        },
        store: {
          select: {
            id: true,
            ownerId: true,
            name: true,
            slug: true,
            logoUrl: true,
            pickupLocation: true,
            owner: {
              select: {
                id: true,
                name: true,
                image: true,
                profile: {
                  select: {
                    fullName: true,
                    avatarUrl: true,
                  },
                },
              },
            },
          },
        },
        _count: {
          select: { messages: true },
        },
        messages: {
          where: { createdAt: { gte: since } },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  },

  async findUnreadCountMap(conversationIds: string[], userId: string, since: Date) {
    if (conversationIds.length === 0) {
      return new Map<string, number>();
    }

    const grouped = await prisma.message.groupBy({
      by: ['conversationId'],
      where: {
        conversationId: { in: conversationIds },
        senderId: { not: userId },
        isRead: false,
        createdAt: { gte: since },
      },
      _count: { id: true },
    });

    const unreadMap = new Map<string, number>();
    for (const row of grouped) {
      unreadMap.set(row.conversationId, row._count.id);
    }
    return unreadMap;
  },

  upsertConversation(buyerId: string, storeId: string) {
    return prisma.conversation.upsert({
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
  },

  findConversationWithStore(conversationId: string) {
    return prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { store: true },
    });
  },

  findMessagesSince(conversationId: string, since: Date) {
    return prisma.message.findMany({
      where: {
        conversationId,
        createdAt: { gte: since },
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  createMessageAndTouchConversation(conversationId: string, senderId: string, body: string) {
    return prisma.$transaction(async (tx) => {
      const msg = await tx.message.create({
        data: {
          conversationId,
          senderId,
          body,
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      return msg;
    });
  },

  markIncomingMessagesRead(conversationId: string, userId: string) {
    return prisma.message.updateMany({
      where: {
        conversationId,
        senderId: { not: userId },
        isRead: false,
      },
      data: { isRead: true },
    });
  },

  deleteMessagesOlderThan(cutoff: Date) {
    return prisma.message.deleteMany({
      where: {
        createdAt: { lt: cutoff },
      },
    });
  },
};
