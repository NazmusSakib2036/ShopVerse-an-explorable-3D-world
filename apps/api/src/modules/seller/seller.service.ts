import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateProductInput,
  CreateShopInput,
  SellerRegisterInput,
} from '@shopverse/shared-types';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

@Injectable()
export class SellerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private async requireSeller(userId: string) {
    const seller = await this.prisma.seller.findUnique({ where: { userId } });
    if (!seller) throw new ForbiddenException('Seller profile required');
    return seller;
  }

  async registerSeller(userId: string, input: SellerRegisterInput) {
    const existing = await this.prisma.seller.findUnique({ where: { userId } });
    if (existing) throw new ConflictException('You already have a seller account');

    return this.prisma.$transaction(async (tx) => {
      const seller = await tx.seller.create({
        data: {
          userId,
          businessName: input.businessName,
          tradeLicenseNo: input.tradeLicenseNo ?? null,
          payoutMethod: input.payoutMethod,
          payoutAccount: { number: input.payoutNumber },
          status: 'PENDING',
        },
      });
      await tx.user.update({ where: { id: userId }, data: { role: 'SELLER' } });
      return seller;
    });
  }

  async getMySellerDashboard(userId: string) {
    const seller = await this.requireSeller(userId);
    const [shops, products, orderItems, commissions] = await Promise.all([
      this.prisma.shop.findMany({
        where: { sellerId: seller.id },
        include: { district: true, template: true, _count: { select: { products: true } } },
      }),
      this.prisma.product.findMany({
        where: { sellerId: seller.id },
        include: { shop: { select: { nameEn: true } }, variants: { include: { inventory: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.orderItem.findMany({
        where: { sellerId: seller.id },
        include: { order: { select: { orderNumber: true, status: true, createdAt: true } } },
        orderBy: { id: 'desc' },
        take: 40,
      }),
      this.prisma.commission.findMany({ where: { sellerId: seller.id } }),
    ]);

    const grossSales = commissions.reduce((s, c) => s + Number(c.grossAmt), 0);
    const totalFees = commissions.reduce((s, c) => s + Number(c.feeAmt), 0);
    const netEarnings = commissions.reduce((s, c) => s + Number(c.netAmt), 0);

    return {
      seller,
      shops,
      products,
      orderItems,
      analytics: {
        grossSales: Math.round(grossSales * 100) / 100,
        totalFees: Math.round(totalFees * 100) / 100,
        netEarnings: Math.round(netEarnings * 100) / 100,
        orderItemCount: orderItems.length,
        shopCount: shops.length,
        productCount: products.length,
      },
    };
  }

  listTemplates() {
    return this.prisma.shopTemplate.findMany({ where: { isActive: true } });
  }

  async createShop(userId: string, input: CreateShopInput) {
    const seller = await this.requireSeller(userId);
    const existingSlug = await this.prisma.shop.findUnique({ where: { slug: input.slug } });
    if (existingSlug) throw new ConflictException('Shop slug already taken');

    const shop = await this.prisma.shop.create({
      data: {
        sellerId: seller.id,
        districtId: input.districtId,
        templateId: input.templateId,
        slug: input.slug,
        nameEn: input.nameEn,
        nameBn: input.nameBn,
        descriptionEn: input.descriptionEn ?? null,
        descriptionBn: input.descriptionBn ?? null,
        doorX: 28,
        doorY: 0,
        doorZ: 4,
      },
    });
    await this.redis.del('world:bootstrap:v1');
    return shop;
  }

  async createProduct(userId: string, input: CreateProductInput) {
    const seller = await this.requireSeller(userId);
    const shop = await this.prisma.shop.findUnique({ where: { id: input.shopId } });
    if (!shop || shop.sellerId !== seller.id) {
      throw new ForbiddenException('You can only add products to your own shops');
    }

    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          shopId: shop.id,
          sellerId: seller.id,
          categoryId: input.categoryId,
          slug: input.slug,
          nameEn: input.nameEn,
          nameBn: input.nameBn,
          descriptionEn: input.descriptionEn,
          descriptionBn: input.descriptionBn,
          basePrice: input.basePrice,
          comparePrice: input.comparePrice ?? null,
          arEnabled: input.arEnabled,
          status: 'ACTIVE',
        },
      });

      const variant = await tx.productVariant.create({
        data: {
          productId: product.id,
          sku: input.sku,
          title: input.variantTitle,
          attributes: { color: input.colorHex },
          price: input.basePrice,
          comparePrice: input.comparePrice ?? null,
          modelAssetId: input.modelAssetId ?? null,
        },
      });

      await tx.inventory.create({
        data: {
          variantId: variant.id,
          quantityOnHand: input.initialStock,
          quantityReserved: 0,
        },
      });

      return { ...product, variants: [variant] };
    });
  }

  async updateInventory(
    userId: string,
    variantId: string,
    quantityOnHand: number,
    lowStockThreshold?: number,
  ) {
    const seller = await this.requireSeller(userId);
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { select: { sellerId: true } } },
    });
    if (!variant || variant.product.sellerId !== seller.id) {
      throw new ForbiddenException('You can only update inventory for your own products');
    }

    return this.prisma.inventory.update({
      where: { variantId },
      data: {
        quantityOnHand,
        ...(lowStockThreshold !== undefined ? { lowStockThreshold } : {}),
      },
    });
  }

  async updateOrderItemFulfillment(userId: string, orderItemId: string, fulfillState: string) {
    const seller = await this.requireSeller(userId);
    const item = await this.prisma.orderItem.findUnique({ where: { id: orderItemId } });
    if (!item || item.sellerId !== seller.id) {
      throw new NotFoundException('Order item not found for this seller');
    }
    return this.prisma.orderItem.update({
      where: { id: orderItemId },
      data: { fulfillState },
    });
  }
}
