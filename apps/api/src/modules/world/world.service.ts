import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  CameraControlPoint,
  MapPinResult,
  WorldBootstrapDto,
} from '@shopverse/shared-types';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

@Injectable()
export class WorldService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getBootstrap(): Promise<WorldBootstrapDto> {
    const cacheKey = 'world:bootstrap:v1';
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as WorldBootstrapDto;
    }

    const [settingsRow, districtRows, pathRows, shopRows, bannerRows] = await Promise.all([
      this.prisma.worldSetting.findUnique({ where: { id: 'global' } }),
      this.prisma.district.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        include: { _count: { select: { shops: true } } },
      }),
      this.prisma.cameraPath.findMany({
        where: { isActive: true },
        orderBy: { slug: 'asc' },
      }),
      this.prisma.shop.findMany({
        where: { isActive: true },
        include: {
          district: { select: { slug: true } },
          template: { select: { slug: true, themeConfig: true } },
          _count: { select: { products: true } },
        },
        orderBy: { ratingAvg: 'desc' },
        take: 12,
      }),
      this.prisma.banner.findMany({
        where: { isActive: true },
        include: { district: { select: { slug: true } } },
        take: 6,
      }),
    ]);

    const payload: WorldBootstrapDto = {
      settings: settingsRow
        ? {
            seasonalTheme: settingsRow.seasonalTheme,
            weatherMode: settingsRow.weatherMode,
            timeOfDayHour: settingsRow.timeOfDayHour,
            autoDayNight: settingsRow.autoDayNight,
          }
        : {
            seasonalTheme: 'DEFAULT',
            weatherMode: 'CLEAR',
            timeOfDayHour: null,
            autoDayNight: true,
          },
      districts: districtRows.map(({ _count, ...d }) => ({
        id: d.id,
        slug: d.slug,
        nameEn: d.nameEn,
        nameBn: d.nameBn,
        descriptionEn: d.descriptionEn,
        descriptionBn: d.descriptionBn,
        accentColor: d.accentColor,
        sortOrder: d.sortOrder,
        spawnX: d.spawnX,
        spawnY: d.spawnY,
        spawnZ: d.spawnZ,
        boundsRadius: d.boundsRadius,
        shopCount: _count.shops,
      })),
      cameraPaths: pathRows.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        purpose: p.purpose,
        controlPoints: p.controlPoints as unknown as CameraControlPoint[],
        durationSec: p.durationSec,
      })),
      featuredShops: shopRows.map((s) => ({
        id: s.id,
        slug: s.slug,
        districtId: s.districtId,
        districtSlug: s.district.slug,
        nameEn: s.nameEn,
        nameBn: s.nameBn,
        descriptionEn: s.descriptionEn,
        descriptionBn: s.descriptionBn,
        doorX: s.doorX,
        doorY: s.doorY,
        doorZ: s.doorZ,
        ratingAvg: Number(s.ratingAvg),
        reviewCount: s.reviewCount,
        templateSlug: s.template.slug,
        themeConfig: s.template.themeConfig as Record<string, unknown>,
        productCount: s._count.products,
      })),
      offers: bannerRows.map((b) => ({
        id: b.id,
        titleEn: b.titleEn,
        titleBn: b.titleBn,
        districtSlug: b.district?.slug ?? null,
        linkUrl: b.linkUrl,
      })),
    };

    await this.redis.set(cacheKey, JSON.stringify(payload), 60);
    return payload;
  }

  async listDistricts() {
    const rows = await this.prisma.district.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { shops: true } } },
    });

    return rows.map(({ _count, ...d }) => ({
      id: d.id,
      slug: d.slug,
      nameEn: d.nameEn,
      nameBn: d.nameBn,
      descriptionEn: d.descriptionEn,
      descriptionBn: d.descriptionBn,
      accentColor: d.accentColor,
      sortOrder: d.sortOrder,
      spawnX: d.spawnX,
      spawnY: d.spawnY,
      spawnZ: d.spawnZ,
      boundsRadius: d.boundsRadius,
      shopCount: _count.shops,
    }));
  }

  async getDistrictBySlug(slug: string) {
    const district = await this.prisma.district.findUnique({
      where: { slug },
      include: {
        shops: {
          where: { isActive: true },
          include: {
            template: true,
            _count: { select: { products: true } },
          },
        },
        worldObjects: { where: { isVisible: true } },
        cameraPaths: { where: { isActive: true } },
      },
    });
    if (!district) throw new NotFoundException('District not found');

    return {
      ...district,
      shops: district.shops.map(({ _count, ...s }) => ({
        id: s.id,
        slug: s.slug,
        districtId: s.districtId,
        districtSlug: district.slug,
        nameEn: s.nameEn,
        nameBn: s.nameBn,
        descriptionEn: s.descriptionEn,
        descriptionBn: s.descriptionBn,
        doorX: s.doorX,
        doorY: s.doorY,
        doorZ: s.doorZ,
        ratingAvg: Number(s.ratingAvg),
        reviewCount: s.reviewCount,
        templateSlug: s.template.slug,
        themeConfig: s.template.themeConfig as Record<string, unknown>,
        productCount: _count.products,
      })),
    };
  }

  async getShopBySlug(slug: string) {
    const shop = await this.prisma.shop.findUnique({
      where: { slug },
      include: {
        district: true,
        template: true,
        products: {
          where: { status: 'ACTIVE' },
          orderBy: { createdAt: 'asc' },
          include: {
            variants: {
              where: { isActive: true },
              include: { inventory: true },
            },
          },
        },
      },
    });

    if (!shop || !shop.isActive) {
      throw new NotFoundException('Shop not found');
    }

    return {
      id: shop.id,
      slug: shop.slug,
      nameEn: shop.nameEn,
      nameBn: shop.nameBn,
      descriptionEn: shop.descriptionEn,
      descriptionBn: shop.descriptionBn,
      doorX: shop.doorX,
      doorY: shop.doorY,
      doorZ: shop.doorZ,
      ratingAvg: Number(shop.ratingAvg),
      reviewCount: shop.reviewCount,
      district: {
        id: shop.district.id,
        slug: shop.district.slug,
        nameEn: shop.district.nameEn,
        nameBn: shop.district.nameBn,
        accentColor: shop.district.accentColor,
      },
      template: {
        slug: shop.template.slug,
        nameEn: shop.template.nameEn,
        nameBn: shop.template.nameBn,
        themeConfig: shop.template.themeConfig as Record<string, unknown>,
      },
      products: shop.products.map((p) => ({
        id: p.id,
        slug: p.slug,
        nameEn: p.nameEn,
        nameBn: p.nameBn,
        descriptionEn: p.descriptionEn,
        descriptionBn: p.descriptionBn,
        basePrice: Number(p.basePrice),
        comparePrice: p.comparePrice !== null ? Number(p.comparePrice) : null,
        ratingAvg: Number(p.ratingAvg),
        reviewCount: p.reviewCount,
        arEnabled: p.arEnabled,
        variants: p.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          title: v.title,
          attributes: (v.attributes as Record<string, unknown>) ?? {},
          price: Number(v.price),
          stockAvailable: Math.max(
            0,
            (v.inventory?.quantityOnHand ?? 0) - (v.inventory?.quantityReserved ?? 0),
          ),
        })),
      })),
    };
  }

  async searchMap(query: string): Promise<MapPinResult[]> {
    const q = query.trim().toLowerCase();
    const [districts, shops] = await Promise.all([
      this.prisma.district.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
      this.prisma.shop.findMany({
        where: { isActive: true },
        include: { district: { select: { slug: true, accentColor: true } } },
      }),
    ]);

    const pins: MapPinResult[] = [];

    for (const d of districts) {
      const hay = `${d.nameEn} ${d.nameBn} ${d.slug} ${d.descriptionEn ?? ''}`.toLowerCase();
      if (!q || hay.includes(q)) {
        pins.push({
          kind: 'district',
          id: d.id,
          slug: d.slug,
          districtSlug: d.slug,
          labelEn: d.nameEn,
          labelBn: d.nameBn,
          accentColor: d.accentColor,
          x: d.spawnX,
          y: d.spawnY,
          z: d.spawnZ,
          href: `/district/${d.slug}`,
        });
      }
    }

    for (const s of shops) {
      const hay = `${s.nameEn} ${s.nameBn} ${s.slug} ${s.descriptionEn ?? ''}`.toLowerCase();
      if (!q || hay.includes(q)) {
        pins.push({
          kind: 'shop',
          id: s.id,
          slug: s.slug,
          districtSlug: s.district.slug,
          labelEn: s.nameEn,
          labelBn: s.nameBn,
          accentColor: s.district.accentColor,
          x: s.doorX,
          y: s.doorY,
          z: s.doorZ,
          href: `/shop/${s.slug}`,
        });
      }
    }

    return pins;
  }
}
