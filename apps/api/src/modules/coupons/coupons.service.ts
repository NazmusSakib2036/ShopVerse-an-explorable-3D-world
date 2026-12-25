import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface EvaluatedCoupon {
  couponId: string;
  code: string;
  type: 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING';
  discountAmount: number;
  freeShipping: boolean;
}

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  async evaluate(rawCode: string, subtotal: number, userId?: string): Promise<EvaluatedCoupon> {
    const code = rawCode.trim().toUpperCase();
    const coupon = await this.prisma.coupon.findUnique({ where: { code } });
    const now = new Date();

    if (!coupon || !coupon.isActive) {
      throw new BadRequestException('Coupon code is invalid');
    }
    if (now < coupon.startsAt || now > coupon.endsAt) {
      throw new BadRequestException('Coupon code has expired or is not active yet');
    }
    if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
      throw new BadRequestException('Coupon usage limit has been reached');
    }
    if (subtotal < Number(coupon.minOrderAmount)) {
      throw new BadRequestException(`Minimum order of ৳${Number(coupon.minOrderAmount)} required for ${code}`);
    }

    if (userId) {
      const userUses = await this.prisma.couponUsage.count({
        where: { couponId: coupon.id, userId },
      });
      if (userUses >= coupon.perUserLimit) {
        throw new BadRequestException('You have already reached the usage limit for this coupon');
      }
    }

    let discountAmount = 0;
    let freeShipping = false;

    if (coupon.type === 'PERCENTAGE') {
      discountAmount = (subtotal * Number(coupon.value)) / 100;
      if (coupon.maxDiscountAmt !== null) {
        discountAmount = Math.min(discountAmount, Number(coupon.maxDiscountAmt));
      }
    } else if (coupon.type === 'FIXED') {
      discountAmount = Math.min(subtotal, Number(coupon.value));
    } else if (coupon.type === 'FREE_SHIPPING') {
      freeShipping = true;
    }

    return {
      couponId: coupon.id,
      code: coupon.code,
      type: coupon.type,
      discountAmount: Math.round(discountAmount * 100) / 100,
      freeShipping,
    };
  }
}
