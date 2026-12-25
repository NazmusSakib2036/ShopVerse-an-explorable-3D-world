import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class GamificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private todayKey(): string {
    return new Date().toISOString().slice(0, 10);
  }

  async listQuests(userId: string) {
    const quests = await this.prisma.quest.findMany({
      where: { isActive: true },
      include: { reward: { include: { coupon: { select: { code: true } } } } },
    });
    const periodKey = this.todayKey();
    const userRows = await this.prisma.userQuest.findMany({
      where: { userId, questId: { in: quests.map((q) => q.id) } },
    });

    return quests.map((q) => {
      const key = q.type === 'DAILY' ? periodKey : 'once';
      const uq = userRows.find((r) => r.questId === q.id && r.periodKey === key);
      return {
        id: q.id,
        code: q.code,
        type: q.type,
        titleEn: q.titleEn,
        titleBn: q.titleBn,
        descEn: q.descEn,
        descBn: q.descBn,
        targetCount: q.targetCount,
        progress: uq?.progress ?? 0,
        completed: !!uq?.completedAt,
        claimed: !!uq?.claimedAt,
        rewardCoins: q.reward?.coinAmount ?? 0,
        rewardCoupon: q.reward?.coupon?.code ?? null,
      };
    });
  }

  async advanceQuest(userId: string, questId: string, amount = 1) {
    const quest = await this.prisma.quest.findUnique({ where: { id: questId } });
    if (!quest || !quest.isActive) throw new NotFoundException('Quest not found');

    const periodKey = quest.type === 'DAILY' ? this.todayKey() : 'once';
    const existing = await this.prisma.userQuest.findUnique({
      where: { userId_questId_periodKey: { userId, questId, periodKey } },
    });

    const nextProgress = Math.min(quest.targetCount, (existing?.progress ?? 0) + amount);
    const completedAt = existing?.completedAt ?? (nextProgress >= quest.targetCount ? new Date() : null);

    return this.prisma.userQuest.upsert({
      where: { userId_questId_periodKey: { userId, questId, periodKey } },
      update: { progress: nextProgress, completedAt },
      create: { userId, questId, periodKey, progress: nextProgress, completedAt },
    });
  }

  async claimReward(userId: string, questId: string) {
    const quest = await this.prisma.quest.findUnique({
      where: { id: questId },
      include: { reward: true },
    });
    if (!quest) throw new NotFoundException('Quest not found');
    const periodKey = quest.type === 'DAILY' ? this.todayKey() : 'once';

    const result = await this.prisma.$transaction(async (tx) => {
      const uq = await tx.userQuest.findUnique({
        where: { userId_questId_periodKey: { userId, questId, periodKey } },
      });
      if (!uq || !uq.completedAt) {
        throw new BadRequestException('Complete the quest before claiming your reward');
      }
      if (uq.claimedAt) {
        throw new BadRequestException('Reward already claimed');
      }

      await tx.userQuest.update({ where: { id: uq.id }, data: { claimedAt: new Date() } });

      let coinsAwarded = 0;
      let newBalance = 0;
      if (quest.reward) {
        await tx.userReward.create({
          data: { userId, rewardId: quest.reward.id, source: `quest:${quest.code}` },
        });
        if (quest.reward.coinAmount && quest.reward.coinAmount > 0) {
          coinsAwarded = quest.reward.coinAmount;
          const updatedUser = await tx.user.update({
            where: { id: userId },
            data: { coinBalance: { increment: coinsAwarded } },
          });
          newBalance = updatedUser.coinBalance;
          await tx.coinTransaction.create({
            data: {
              userId,
              delta: coinsAwarded,
              balance: newBalance,
              reason: `Quest reward: ${quest.titleEn}`,
              refId: quest.id,
            },
          });
        }
      }
      return { coinsAwarded, newBalance };
    });

    await this.notifications.send({
      userId,
      type: 'REWARD_CLAIMED',
      title: `Earned ${result.coinsAwarded} ShopVerse Coins!`,
      body: `Reward claimed for completing "${quest.titleEn}".`,
    });

    return { ok: true, ...result };
  }

  async getActiveFlashSales() {
    const now = new Date();
    const sales = await this.prisma.flashSale.findMany({
      where: { isActive: true, startsAt: { lte: now }, endsAt: { gte: now } },
      include: {
        items: {
          include: {
            product: { select: { id: true, slug: true, nameEn: true, nameBn: true, basePrice: true } },
            variant: { select: { id: true, title: true } },
          },
        },
      },
      orderBy: { endsAt: 'asc' },
    });

    return sales.map((s) => ({
      id: s.id,
      titleEn: s.titleEn,
      titleBn: s.titleBn,
      endsAt: s.endsAt.toISOString(),
      items: s.items.map((i) => ({
        id: i.id,
        productSlug: i.product.slug,
        nameEn: i.product.nameEn,
        nameBn: i.product.nameBn,
        originalPrice: Number(i.product.basePrice),
        salePrice: Number(i.salePrice),
        remaining: Math.max(0, i.quota - i.soldCount),
        quota: i.quota,
      })),
    }));
  }

  async recordVisit(userId: string | undefined, payload: { districtSlug?: string; shopSlug?: string }) {
    const [district, shop] = await Promise.all([
      payload.districtSlug ? this.prisma.district.findUnique({ where: { slug: payload.districtSlug } }) : null,
      payload.shopSlug ? this.prisma.shop.findUnique({ where: { slug: payload.shopSlug } }) : null,
    ]);
    await this.prisma.userVisit.create({
      data: {
        userId: userId ?? null,
        districtId: district?.id ?? shop?.districtId ?? null,
        shopId: shop?.id ?? null,
      },
    });
    return { recorded: true };
  }

  async getRecentVisitsAndRecommendations(userId: string) {
    const visits = await this.prisma.userVisit.findMany({
      where: { userId },
      include: {
        district: { select: { slug: true, nameEn: true, nameBn: true, accentColor: true } },
        shop: { select: { slug: true, nameEn: true, nameBn: true } },
      },
      orderBy: { visitedAt: 'desc' },
      take: 12,
    });

    const visitedDistrictIds = [...new Set(visits.map((v) => v.districtId).filter(Boolean))] as string[];
    const recommended = await this.prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        ...(visitedDistrictIds.length > 0 ? { shop: { districtId: { in: visitedDistrictIds } } } : {}),
      },
      include: { shop: { select: { nameEn: true, slug: true } } },
      orderBy: { ratingAvg: 'desc' },
      take: 6,
    });

    return {
      recentVisits: visits.map((v) => ({
        id: v.id,
        district: v.district,
        shop: v.shop,
        visitedAt: v.visitedAt,
      })),
      recommendations: recommended.map((p) => ({
        id: p.id,
        slug: p.slug,
        nameEn: p.nameEn,
        nameBn: p.nameBn,
        basePrice: Number(p.basePrice),
        shopName: p.shop.nameEn,
        ratingAvg: Number(p.ratingAvg),
      })),
    };
  }
}
