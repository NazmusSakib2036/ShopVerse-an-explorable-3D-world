import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ShippingService {
  constructor(private readonly prisma: PrismaService) {}

  listZones() {
    return this.prisma.shippingZone.findMany({ where: { isActive: true } });
  }

  async quote(division: string, subtotal: number, weightGrams = 500) {
    const zones = await this.prisma.shippingZone.findMany({ where: { isActive: true } });
    const norm = division.trim().toLowerCase();

    const matched =
      zones.find((z) => {
        const regions = (z.regions as string[] | null) ?? [];
        return regions.some((r) => r.toLowerCase() === norm);
      }) ?? zones[zones.length - 1];

    if (!matched) {
      return { zoneId: null, zoneName: 'Standard', fee: 120, estimatedDays: '2-5 business days' };
    }

    const freeAbove = matched.freeAboveAmt !== null ? Number(matched.freeAboveAmt) : null;
    if (freeAbove !== null && subtotal >= freeAbove) {
      return {
        zoneId: matched.id,
        zoneName: matched.nameEn,
        fee: 0,
        estimatedDays: matched.estimatedDays,
      };
    }

    const extraKg = Math.max(0, Math.ceil((weightGrams - 1000) / 1000));
    const fee = Number(matched.baseFee) + extraKg * Number(matched.perKgFee);
    return {
      zoneId: matched.id,
      zoneName: matched.nameEn,
      fee: Math.round(fee * 100) / 100,
      estimatedDays: matched.estimatedDays,
    };
  }
}
