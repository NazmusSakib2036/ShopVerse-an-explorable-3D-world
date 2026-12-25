import { BadRequestException } from '@nestjs/common';
import { CouponsService } from '../src/modules/coupons/coupons.service';
import type { PrismaService } from '../src/prisma/prisma.service';

describe('CouponsService', () => {
  it('computes percentage discount capped by maxDiscountAmt', async () => {
    const prisma = {
      coupon: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'c-1',
          code: 'WELCOME10',
          type: 'PERCENTAGE',
          value: 10,
          minOrderAmount: 1000,
          maxDiscountAmt: 300,
          usageLimit: 100,
          perUserLimit: 1,
          usedCount: 5,
          startsAt: new Date('2025-01-01'),
          endsAt: new Date('2028-01-01'),
          isActive: true,
        }),
      },
      couponUsage: { count: jest.fn().mockResolvedValue(0) },
    };

    const svc = new CouponsService(prisma as unknown as PrismaService);
    const res = await svc.evaluate('welcome10', 5000, 'u-1');
    expect(res.discountAmount).toBe(300); // 10% of 5000 = 500, capped at 300
    expect(res.code).toBe('WELCOME10');
  });

  it('rejects coupon when subtotal is below minimum order', async () => {
    const prisma = {
      coupon: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'c-1',
          code: 'WELCOME10',
          type: 'PERCENTAGE',
          value: 10,
          minOrderAmount: 2000,
          maxDiscountAmt: 500,
          usageLimit: null,
          perUserLimit: 1,
          usedCount: 0,
          startsAt: new Date('2025-01-01'),
          endsAt: new Date('2028-01-01'),
          isActive: true,
        }),
      },
      couponUsage: { count: jest.fn().mockResolvedValue(0) },
    };

    const svc = new CouponsService(prisma as unknown as PrismaService);
    await expect(svc.evaluate('WELCOME10', 900, 'u-1')).rejects.toBeInstanceOf(BadRequestException);
  });
});
