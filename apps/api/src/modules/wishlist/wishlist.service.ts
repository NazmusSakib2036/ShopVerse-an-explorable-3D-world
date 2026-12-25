import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class WishlistService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureDefault(userId: string) {
    let wl = await this.prisma.wishlist.findFirst({ where: { userId, isShared: false } });
    if (!wl) {
      wl = await this.prisma.wishlist.create({
        data: { userId, name: 'My Wishlist', isShared: false },
      });
    }
    return wl;
  }

  async getDefault(userId: string) {
    const wl = await this.ensureDefault(userId);
    const items = await this.prisma.wishlistItem.findMany({
      where: { wishlistId: wl.id },
      include: {
        product: {
          select: {
            id: true,
            slug: true,
            nameEn: true,
            nameBn: true,
            basePrice: true,
            shop: { select: { slug: true, nameEn: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      id: wl.id,
      items: items.map((i) => ({
        id: i.id,
        productId: i.productId,
        slug: i.product.slug,
        nameEn: i.product.nameEn,
        nameBn: i.product.nameBn,
        basePrice: Number(i.product.basePrice),
        shopName: i.product.shop.nameEn,
      })),
    };
  }

  async toggle(userId: string, productId: string, variantId?: string) {
    const wl = await this.ensureDefault(userId);
    const existing = await this.prisma.wishlistItem.findUnique({
      where: { wishlistId_productId: { wishlistId: wl.id, productId } },
    });
    if (existing) {
      await this.prisma.wishlistItem.delete({ where: { id: existing.id } });
      return { saved: false };
    }
    await this.prisma.wishlistItem.create({
      data: { wishlistId: wl.id, productId, variantId: variantId ?? null, addedById: userId },
    });
    return { saved: true };
  }
}
