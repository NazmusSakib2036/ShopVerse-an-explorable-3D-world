import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class MultiplayerService {
  constructor(private readonly prisma: PrismaService) {}

  async createRoom(userId: string) {
    const code = randomBytes(3).toString('hex').toUpperCase();
    const wishlist = await this.prisma.wishlist.create({
      data: { userId, name: `Room ${code} Wishlist`, isShared: true },
    });

    const room = await this.prisma.sharedRoom.create({
      data: {
        code,
        hostUserId: userId,
        wishlistId: wishlist.id,
        expiresAt: new Date(Date.now() + 12 * 3600 * 1000),
        members: { create: { userId } },
      },
      include: {
        members: { include: { user: { select: { id: true, name: true, avatarConfig: true } } } },
        wishlist: { include: { items: { include: { product: { select: { id: true, slug: true, nameEn: true, basePrice: true } } } } } },
      },
    });
    return room;
  }

  async getRoom(code: string) {
    const room = await this.prisma.sharedRoom.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        members: { include: { user: { select: { id: true, name: true, avatarConfig: true } } } },
        wishlist: {
          include: {
            items: {
              include: { product: { select: { id: true, slug: true, nameEn: true, basePrice: true } } },
            },
          },
        },
      },
    });
    if (!room || !room.isActive) throw new NotFoundException('Shared room not found or expired');
    return room;
  }

  async joinRoom(userId: string, code: string) {
    const room = await this.getRoom(code);
    await this.prisma.sharedRoomMember.upsert({
      where: { roomId_userId: { roomId: room.id, userId } },
      update: {},
      create: { roomId: room.id, userId },
    });
    return this.getRoom(code);
  }

  async toggleSharedWishlistItem(userId: string, code: string, productId: string) {
    const room = await this.getRoom(code);
    if (!room.wishlistId) throw new NotFoundException('Room wishlist unavailable');

    const existing = await this.prisma.wishlistItem.findUnique({
      where: { wishlistId_productId: { wishlistId: room.wishlistId, productId } },
    });
    if (existing) {
      await this.prisma.wishlistItem.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.wishlistItem.create({
        data: { wishlistId: room.wishlistId, productId, addedById: userId },
      });
    }
    return this.getRoom(code);
  }
}
