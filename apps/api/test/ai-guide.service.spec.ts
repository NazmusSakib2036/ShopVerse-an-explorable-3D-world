import { AiGuideService } from '../src/modules/ai-guide/ai-guide.service';
import type { PrismaService } from '../src/prisma/prisma.service';

describe('AiGuideService (EN + BN)', () => {
  it('detects Bangla queries and returns Bangla reply + navigation target', async () => {
    const prisma = {
      product: {
        findMany: jest.fn().mockResolvedValue([
          {
            slug: 'jamdani-festive-shawl',
            nameEn: 'Jamdani Festive Shawl',
            nameBn: 'জামদানি উৎসব শাল',
            basePrice: 5200,
            shop: {
              slug: 'nokshi-heritage',
              district: { slug: 'fashion', nameEn: 'Fashion District', nameBn: 'ফ্যাশন জেলা' },
            },
          },
        ]),
      },
    };

    const svc = new AiGuideService(prisma as unknown as PrismaService);
    const res = await svc.chat('আমি একটি জামদানি শাল খুঁজছি', 'en');
    expect(res.locale).toBe('bn');
    expect(res.navigateTo?.districtSlug).toBe('fashion');
    expect(res.recommendedProducts[0].slug).toBe('jamdani-festive-shawl');
  });

  it('routes English gaming keyword queries to Gaming Arcade', async () => {
    const prisma = {
      product: {
        findMany: jest.fn().mockResolvedValue([
          {
            slug: 'phantom-mech-keyboard',
            nameEn: 'Phantom Mech Keyboard',
            nameBn: 'ফ্যান্টম মেকানিক্যাল কিবোর্ড',
            basePrice: 5800,
            shop: {
              slug: 'neon-arcade-gear',
              district: { slug: 'gaming', nameEn: 'Gaming Arcade', nameBn: 'গেমিং আর্কেড' },
            },
          },
        ]),
      },
    };

    const svc = new AiGuideService(prisma as unknown as PrismaService);
    const res = await svc.chat('Show me a gaming keyboard', 'en');
    expect(res.locale).toBe('en');
    expect(res.navigateTo?.href).toBe('/en/district/gaming');
  });
});
