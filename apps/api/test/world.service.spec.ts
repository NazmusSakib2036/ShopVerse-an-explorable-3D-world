import { NotFoundException } from '@nestjs/common';
import { WorldService } from '../src/modules/world/world.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { RedisService } from '../src/redis/redis.service';

describe('WorldService', () => {
  function makeRedis() {
    const store = new Map<string, string>();
    return {
      get: jest.fn(async (k: string) => store.get(k) ?? null),
      set: jest.fn(async (k: string, v: string) => {
        store.set(k, v);
      }),
    };
  }

  it('caches bootstrap payload after first read', async () => {
    const redis = makeRedis();
    const prisma = {
      worldSetting: { findUnique: jest.fn().mockResolvedValue(null) },
      district: { findMany: jest.fn().mockResolvedValue([]) },
      cameraPath: { findMany: jest.fn().mockResolvedValue([]) },
      shop: { findMany: jest.fn().mockResolvedValue([]) },
      banner: { findMany: jest.fn().mockResolvedValue([]) },
    };

    const svc = new WorldService(prisma as unknown as PrismaService, redis as unknown as RedisService);
    const first = await svc.getBootstrap();
    const second = await svc.getBootstrap();

    expect(first.settings.weatherMode).toBe('CLEAR');
    expect(second).toEqual(first);
    expect(prisma.district.findMany).toHaveBeenCalledTimes(1);
  });

  it('filters map pins by query across districts and shops', async () => {
    const prisma = {
      district: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'd1', slug: 'fashion', nameEn: 'Fashion District', nameBn: 'ফ্যাশন জেলা', descriptionEn: 'Boutiques', accentColor: '#ec4899', spawnX: 0, spawnY: 0, spawnZ: 28 },
          { id: 'd2', slug: 'gaming', nameEn: 'Gaming Arcade', nameBn: 'গেমিং আর্কেড', descriptionEn: 'Consoles', accentColor: '#8b5cf6', spawnX: 450, spawnY: 0, spawnZ: 28 },
        ]),
      },
      shop: {
        findMany: jest.fn().mockResolvedValue([
          { id: 's1', slug: 'nokshi-heritage', nameEn: 'Nokshi Heritage', nameBn: 'নকশী হেরিটেজ', descriptionEn: 'Jamdani', doorX: 12, doorY: 0, doorZ: 4, district: { slug: 'fashion', accentColor: '#ec4899' } },
        ]),
      },
    };

    const svc = new WorldService(prisma as unknown as PrismaService, makeRedis() as unknown as RedisService);
    const results = await svc.searchMap('nokshi');
    expect(results).toHaveLength(1);
    expect(results[0].slug).toBe('nokshi-heritage');
    expect(results[0].kind).toBe('shop');
  });

  it('throws NotFoundException for unknown shop slug', async () => {
    const prisma = {
      shop: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const svc = new WorldService(prisma as unknown as PrismaService, makeRedis() as unknown as RedisService);
    await expect(svc.getShopBySlug('missing-shop')).rejects.toBeInstanceOf(NotFoundException);
  });
});
