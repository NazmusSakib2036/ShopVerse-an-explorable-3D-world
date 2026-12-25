import { Injectable, NotFoundException } from '@nestjs/common';
import type { ProductDetailDto } from '@shopverse/shared-types';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  listCategories() {
    return this.prisma.category.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async listProducts(filters: {
    q?: string;
    district?: string;
    shop?: string;
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(48, Math.max(1, filters.limit ?? 20));
    const where: Record<string, unknown> = { status: 'ACTIVE' };

    if (filters.shop) {
      where.shop = { slug: filters.shop };
    } else if (filters.district) {
      where.shop = { district: { slug: filters.district } };
    }
    if (filters.category) {
      where.category = { slug: filters.category };
    }
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      where.basePrice = {
        ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
        ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
      };
    }
    if (filters.q?.trim()) {
      const q = filters.q.trim();
      where.OR = [
        { nameEn: { contains: q } },
        { nameBn: { contains: q } },
        { descriptionEn: { contains: q } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          shop: { select: { slug: true, nameEn: true, nameBn: true, district: { select: { slug: true, accentColor: true } } } },
          variants: { where: { isActive: true }, include: { inventory: true } },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      total,
      page,
      limit,
      items: items.map((p) => ({
        id: p.id,
        slug: p.slug,
        nameEn: p.nameEn,
        nameBn: p.nameBn,
        basePrice: Number(p.basePrice),
        comparePrice: p.comparePrice !== null ? Number(p.comparePrice) : null,
        ratingAvg: Number(p.ratingAvg),
        reviewCount: p.reviewCount,
        arEnabled: p.arEnabled,
        shopSlug: p.shop.slug,
        shopNameEn: p.shop.nameEn,
        districtSlug: p.shop.district.slug,
        accentColor: p.shop.district.accentColor,
        colorHex: (p.variants[0]?.attributes as Record<string, unknown> | undefined)?.color ?? p.shop.district.accentColor,
        stockTotal: p.variants.reduce(
          (sum, v) => sum + Math.max(0, (v.inventory?.quantityOnHand ?? 0) - (v.inventory?.quantityReserved ?? 0)),
          0,
        ),
      })),
    };
  }

  async getProductBySlug(slug: string): Promise<ProductDetailDto> {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: {
        shop: { include: { district: true } },
        variants: {
          where: { isActive: true },
          include: { inventory: true },
          orderBy: { price: 'asc' },
        },
        reviews: {
          where: { isApproved: true },
          include: { user: { select: { name: true } } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });

    if (!product || product.status !== 'ACTIVE') {
      throw new NotFoundException('Product not found');
    }

    return {
      id: product.id,
      slug: product.slug,
      nameEn: product.nameEn,
      nameBn: product.nameBn,
      descriptionEn: product.descriptionEn,
      descriptionBn: product.descriptionBn,
      basePrice: Number(product.basePrice),
      comparePrice: product.comparePrice !== null ? Number(product.comparePrice) : null,
      arEnabled: product.arEnabled,
      ratingAvg: Number(product.ratingAvg),
      reviewCount: product.reviewCount,
      shop: {
        id: product.shop.id,
        slug: product.shop.slug,
        nameEn: product.shop.nameEn,
        nameBn: product.shop.nameBn,
      },
      district: {
        slug: product.shop.district.slug,
        nameEn: product.shop.district.nameEn,
        nameBn: product.shop.district.nameBn,
        accentColor: product.shop.district.accentColor,
      },
      variants: product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        title: v.title,
        attributes: (v.attributes as Record<string, unknown>) ?? {},
        price: Number(v.price),
        comparePrice: v.comparePrice !== null ? Number(v.comparePrice) : null,
        stockAvailable: Math.max(0, (v.inventory?.quantityOnHand ?? 0) - (v.inventory?.quantityReserved ?? 0)),
      })),
      reviews: product.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        body: r.body,
        isVerifiedPurchase: r.isVerifiedPurchase,
        authorName: r.user.name,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }
}
