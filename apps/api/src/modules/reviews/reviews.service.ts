import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { CreateReviewInput } from '@shopverse/shared-types';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, productSlug: string, input: CreateReviewInput) {
    const product = await this.prisma.product.findUnique({ where: { slug: productSlug } });
    if (!product) throw new NotFoundException('Product not found');

    // Verified-purchase check: user must have a non-cancelled order containing this product
    const matchingOrder = await this.prisma.order.findFirst({
      where: {
        userId,
        status: { in: ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] },
        items: { some: { productId: product.id } },
      },
      select: { id: true },
    });

    if (!matchingOrder) {
      throw new ForbiddenException('Only verified purchasers can review this product');
    }

    const review = await this.prisma.review.upsert({
      where: { productId_userId: { productId: product.id, userId } },
      update: {
        rating: input.rating,
        title: input.title ?? null,
        body: input.body,
        orderId: matchingOrder.id,
        isVerifiedPurchase: true,
      },
      create: {
        productId: product.id,
        userId,
        orderId: matchingOrder.id,
        rating: input.rating,
        title: input.title ?? null,
        body: input.body,
        isVerifiedPurchase: true,
      },
      include: { user: { select: { name: true } } },
    });

    const agg = await this.prisma.review.aggregate({
      where: { productId: product.id, isApproved: true },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await this.prisma.product.update({
      where: { id: product.id },
      data: {
        ratingAvg: agg._avg.rating ?? 0,
        reviewCount: agg._count.rating,
      },
    });

    return {
      id: review.id,
      rating: review.rating,
      title: review.title,
      body: review.body,
      isVerifiedPurchase: review.isVerifiedPurchase,
      authorName: review.user.name,
      createdAt: review.createdAt.toISOString(),
    };
  }
}
