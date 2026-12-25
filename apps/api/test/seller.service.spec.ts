import { ForbiddenException } from '@nestjs/common';
import { SellerService } from '../src/modules/seller/seller.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { RedisService } from '../src/redis/redis.service';

describe('SellerService RBAC isolation', () => {
  const redis = { del: jest.fn() } as unknown as RedisService;

  it('prevents a seller from updating inventory of another seller product', async () => {
    const prisma = {
      seller: { findUnique: jest.fn().mockResolvedValue({ id: 'seller-A' }) },
      productVariant: {
        findUnique: jest.fn().mockResolvedValue({ id: 'v-1', product: { sellerId: 'seller-B' } }),
      },
      inventory: { update: jest.fn() },
    };

    const svc = new SellerService(prisma as unknown as PrismaService, redis);
    await expect(svc.updateInventory('user-A', 'v-1', 99)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.inventory.update).not.toHaveBeenCalled();
  });

  it('prevents a seller from adding products to another seller shop', async () => {
    const prisma = {
      seller: { findUnique: jest.fn().mockResolvedValue({ id: 'seller-A' }) },
      shop: { findUnique: jest.fn().mockResolvedValue({ id: 'shop-B', sellerId: 'seller-B' }) },
    };

    const svc = new SellerService(prisma as unknown as PrismaService, redis);
    await expect(
      svc.createProduct('user-A', {
        shopId: 'shop-B',
        categoryId: 'cat-1',
        slug: 'hijack',
        nameEn: 'Hack',
        nameBn: 'হ্যাক',
        descriptionEn: 'desc text',
        descriptionBn: 'বিবরণ',
        basePrice: 100,
        sku: 'HK-1',
        variantTitle: 'Std',
        colorHex: '#000000',
        initialStock: 5,
        arEnabled: false,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
