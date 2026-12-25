import { Injectable, NotFoundException } from '@nestjs/common';
import type { AdminWorldObjectInput } from '@shopverse/shared-types';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly notifications: NotificationsService,
  ) {}

  private async audit(actorId: string, action: string, entityType: string, entityId: string | null, afterJson?: unknown) {
    await this.prisma.auditLog.create({
      data: {
        actorId,
        action,
        entityType,
        entityId,
        afterJson: (afterJson ?? undefined) as never,
      },
    });
  }

  async getAnalyticsOverview() {
    const [
      usersCount,
      sellersCount,
      productsCount,
      ordersCount,
      paidOrdersCount,
      revenueAgg,
      activeCartsCount,
      visitsByDistrict,
      visitsCount,
      recentOrders,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.seller.count(),
      this.prisma.product.count(),
      this.prisma.order.count(),
      this.prisma.order.count({ where: { paymentStatus: 'SUCCEEDED' } }),
      this.prisma.order.aggregate({
        where: { status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        _sum: { grandTotal: true },
      }),
      this.prisma.cart.count({ where: { items: { some: {} } } }),
      this.prisma.userVisit.groupBy({
        by: ['districtId'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 6,
      }),
      this.prisma.userVisit.count(),
      this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { user: { select: { name: true, email: true } } },
      }),
    ]);

    const districts = await this.prisma.district.findMany({
      select: { id: true, nameEn: true, slug: true, accentColor: true },
    });
    const districtMap = new Map(districts.map((d) => [d.id, d]));

    return {
      kpis: {
        totalRevenue: Number(revenueAgg._sum.grandTotal ?? 0),
        totalOrders: ordersCount,
        paidOrders: paidOrdersCount,
        totalUsers: usersCount,
        totalSellers: sellersCount,
        totalProducts: productsCount,
      },
      conversionFunnel: [
        { stage: 'World Visits', count: Math.max(visitsCount, usersCount) },
        { stage: 'Active Carts', count: activeCartsCount },
        { stage: 'Orders Placed', count: ordersCount },
        { stage: 'Paid / Confirmed', count: paidOrdersCount },
      ],
      topAreas: visitsByDistrict
        .filter((v) => v.districtId)
        .map((v) => {
          const d = districtMap.get(v.districtId!);
          return {
            districtId: v.districtId,
            nameEn: d?.nameEn ?? 'Unknown',
            slug: d?.slug ?? 'unknown',
            accentColor: d?.accentColor ?? '#6366f1',
            visits: v._count.id,
          };
        }),
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.user.name,
        status: o.status,
        paymentStatus: o.paymentStatus,
        grandTotal: Number(o.grandTotal),
        createdAt: o.createdAt,
      })),
    };
  }

  listUsers() {
    return this.prisma.user.findMany({
      select: { id: true, email: true, phone: true, name: true, role: true, status: true, coinBalance: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async updateUserStatus(actorId: string, userId: string, status: 'ACTIVE' | 'SUSPENDED') {
    const updated = await this.prisma.user.update({ where: { id: userId }, data: { status } });
    await this.audit(actorId, 'ADMIN_USER_STATUS', 'user', userId, { status });
    return updated;
  }

  listSellers() {
    return this.prisma.seller.findMany({
      include: { user: { select: { name: true, email: true } }, _count: { select: { shops: true, products: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateSeller(actorId: string, sellerId: string, status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED', commissionRatePct?: number) {
    const updated = await this.prisma.seller.update({
      where: { id: sellerId },
      data: {
        status,
        ...(status === 'APPROVED' ? { verifiedAt: new Date() } : {}),
        ...(commissionRatePct !== undefined ? { commissionRatePct } : {}),
      },
    });
    await this.audit(actorId, 'ADMIN_SELLER_UPDATE', 'seller', sellerId, { status, commissionRatePct });
    return updated;
  }

  listOrders() {
    return this.prisma.order.findMany({
      include: { user: { select: { name: true, email: true } }, items: true, payments: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async updateOrderStatus(
    actorId: string,
    orderId: string,
    status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED',
    trackingCode?: string,
    note?: string,
  ) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.orderStatusHistory.create({
        data: { orderId, status, note: note ?? `Updated by admin to ${status}`, changedBy: actorId },
      });
      return tx.order.update({
        where: { id: orderId },
        data: { status, ...(trackingCode !== undefined ? { trackingCode } : {}) },
      });
    });

    await this.notifications.send({
      userId: order.userId,
      type: 'ORDER_STATUS',
      title: `Order ${order.orderNumber}: ${status}`,
      body: trackingCode ? `Tracking code: ${trackingCode}` : `Your order status is now ${status}.`,
    });
    await this.audit(actorId, 'ADMIN_ORDER_STATUS', 'order', orderId, { status, trackingCode });
    return updated;
  }

  listCommissions() {
    return this.prisma.commission.findMany({
      include: { seller: { select: { businessName: true } }, order: { select: { orderNumber: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  listCoupons() {
    return this.prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async createCoupon(
    actorId: string,
    input: {
      code: string;
      type: 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING';
      value: number;
      minOrderAmount: number;
      maxDiscountAmt?: number | null;
      usageLimit?: number | null;
      perUserLimit: number;
      startsAt: string;
      endsAt: string;
    },
  ) {
    const created = await this.prisma.coupon.create({
      data: {
        ...input,
        code: input.code.toUpperCase(),
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
      },
    });
    await this.audit(actorId, 'ADMIN_COUPON_CREATE', 'coupon', created.id, { code: created.code });
    return created;
  }

  listBanners() {
    return this.prisma.banner.findMany({ include: { district: { select: { nameEn: true } } } });
  }

  async createBanner(actorId: string, input: {
    districtId?: string | null;
    shopId?: string | null;
    titleEn: string;
    titleBn: string;
    linkUrl?: string | null;
    placement: string;
    isActive: boolean;
  }) {
    const banner = await this.prisma.banner.create({ data: input });
    await this.redis.del('world:bootstrap:v1');
    await this.audit(actorId, 'ADMIN_BANNER_CREATE', 'banner', banner.id, { titleEn: banner.titleEn });
    return banner;
  }

  // ───────── WORLD SETTINGS & VISUAL 3D WORLD EDITOR ─────────

  getWorldSettings() {
    return this.prisma.worldSetting.findUnique({ where: { id: 'global' } });
  }

  async updateWorldSettings(
    actorId: string,
    input: {
      seasonalTheme?: 'DEFAULT' | 'EID' | 'POHELA_BOISHAKH' | 'WINTER';
      weatherMode?: 'CLEAR' | 'RAIN' | 'FOG' | 'SNOW' | 'FESTIVE';
      timeOfDayHour?: number | null;
      autoDayNight?: boolean;
    },
  ) {
    const updated = await this.prisma.worldSetting.upsert({
      where: { id: 'global' },
      update: input,
      create: { id: 'global', ...input },
    });
    await this.redis.del('world:bootstrap:v1');
    await this.audit(actorId, 'ADMIN_WORLD_SETTINGS', 'world_settings', 'global', input);
    return updated;
  }

  listWorldObjects(districtId?: string) {
    return this.prisma.worldObject.findMany({
      where: districtId ? { districtId } : undefined,
      include: { district: { select: { slug: true, nameEn: true } }, asset: { select: { cdnUrl: true, objectKey: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createWorldObject(actorId: string, input: AdminWorldObjectInput) {
    const created = await this.prisma.worldObject.create({
      data: {
        ...input,
        shopId: input.shopId ?? null,
        assetId: input.assetId ?? null,
        properties: (input.properties ?? undefined) as never,
      },
    });
    await this.redis.del('world:bootstrap:v1');
    await this.audit(actorId, 'WORLD_OBJECT_CREATE', 'world_object', created.id, { label: created.label });
    return created;
  }

  async updateWorldObject(actorId: string, id: string, input: Partial<AdminWorldObjectInput>) {
    const updated = await this.prisma.worldObject.update({
      where: { id },
      data: {
        ...input,
        properties: input.properties !== undefined ? ((input.properties ?? undefined) as never) : undefined,
      },
    });
    // Keep linked Shop building door position synced when moved in Visual World Editor
    if (updated.shopId && (input.posX !== undefined || input.posZ !== undefined)) {
      await this.prisma.shop.update({
        where: { id: updated.shopId },
        data: { doorX: updated.posX, doorZ: updated.posZ + 8 },
      });
    }
    await this.redis.del('world:bootstrap:v1');
    await this.audit(actorId, 'WORLD_OBJECT_UPDATE', 'world_object', id, input);
    return updated;
  }

  async deleteWorldObject(actorId: string, id: string) {
    await this.prisma.worldObject.delete({ where: { id } });
    await this.redis.del('world:bootstrap:v1');
    await this.audit(actorId, 'WORLD_OBJECT_DELETE', 'world_object', id);
    return { deleted: true };
  }

  listAuditLogs() {
    return this.prisma.auditLog.findMany({
      include: { actor: { select: { name: true, email: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });
  }
}
