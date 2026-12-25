import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface GuideResponse {
  reply: string;
  locale: 'en' | 'bn';
  recommendedProducts: {
    slug: string;
    nameEn: string;
    nameBn: string;
    basePrice: number;
    shopSlug: string;
    districtSlug: string;
  }[];
  navigateTo: {
    label: string;
    href: string;
    districtSlug: string;
  } | null;
}

const KEYWORD_MAP: Record<string, string> = {
  // Bangla + English district/intent keywords
  'ফ্যাশন': 'fashion', 'পোশাক': 'fashion', 'জামদানি': 'fashion', 'শাল': 'fashion', 'সিল্ক': 'fashion', 'dress': 'fashion', 'silk': 'fashion', 'fashion': 'fashion', 'shirt': 'fashion', 'shawl': 'fashion',
  'ইলেকট্রনিক্স': 'electronics', 'ফোন': 'electronics', 'হেডফোন': 'electronics', 'ঘড়ি': 'electronics', 'tech': 'electronics', 'headphone': 'electronics', 'watch': 'electronics', 'audio': 'electronics',
  'ফার্নিচার': 'home', 'চেয়ার': 'home', 'ল্যাম্প': 'home', 'ঘর': 'home', 'furniture': 'home', 'chair': 'home', 'lamp': 'home', 'home': 'home',
  'বই': 'books', 'book': 'books', 'read': 'books', 'পড়া': 'books', 'ঢাকা': 'books',
  'কফি': 'food', 'মধু': 'food', 'খাবার': 'food', 'coffee': 'food', 'honey': 'food', 'food': 'food',
  'গেমিং': 'gaming', 'কিবোর্ড': 'gaming', 'মাউস': 'gaming', 'gaming': 'gaming', 'keyboard': 'gaming', 'mouse': 'gaming',
};

@Injectable()
export class AiGuideService {
  constructor(private readonly prisma: PrismaService) {}

  private detectLocale(text: string, preferred: 'en' | 'bn'): 'en' | 'bn' {
    return /[\u0980-\u09FF]/.test(text) ? 'bn' : preferred;
  }

  async chat(message: string, preferredLocale: 'en' | 'bn' = 'en'): Promise<GuideResponse> {
    const locale = this.detectLocale(message, preferredLocale);
    const lower = message.toLowerCase();

    let targetDistrictSlug: string | null = null;
    for (const [kw, slug] of Object.entries(KEYWORD_MAP)) {
      if (lower.includes(kw)) {
        targetDistrictSlug = slug;
        break;
      }
    }

    const products = await this.prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        ...(targetDistrictSlug
          ? { shop: { district: { slug: targetDistrictSlug } } }
          : {}),
      },
      include: { shop: { include: { district: true } } },
      orderBy: { ratingAvg: 'desc' },
      take: 4,
    });

    const firstDistrict = products[0]?.shop.district;
    const navigateTo = firstDistrict
      ? {
          label: locale === 'bn' ? `${firstDistrict.nameBn}-এ নিয়ে চলুন` : `Walk me to ${firstDistrict.nameEn}`,
          href: `/${locale}/district/${firstDistrict.slug}`,
          districtSlug: firstDistrict.slug,
        }
      : null;

    const reply =
      locale === 'bn'
        ? targetDistrictSlug && firstDistrict
          ? `আপনার জন্য আমি ${firstDistrict.nameBn}-এ দারুণ ${products.length}টি পণ্য খুঁজে পেয়েছি! নিচের যেকোনো পণ্যে ক্লিক করুন অথবা আমি আপনাকে সরাসরি দোকানে নিয়ে যাচ্ছি।`
          : `স্বাগতম! আমি আপনার এআই শপিং গাইড। ফ্যাশন, ইলেকট্রনিক্স, হোম, বই, খাবার অথবা গেমিং—কী খুঁজছেন বলুন, আমি আপনাকে সরাসরি সেখানে নিয়ে যাব।`
        : targetDistrictSlug && firstDistrict
          ? `I found ${products.length} top-rated picks in ${firstDistrict.nameEn}! Tap any item below to inspect it in 3D, or let me guide you straight to the shop.`
          : `Hi! I'm your ShopVerse AI Guide. Ask me in English or Bangla for fashion, electronics, home decor, books, coffee, or gaming gear — I'll recommend items and walk you right there.`;

    return {
      reply,
      locale,
      recommendedProducts: products.map((p) => ({
        slug: p.slug,
        nameEn: p.nameEn,
        nameBn: p.nameBn,
        basePrice: Number(p.basePrice),
        shopSlug: p.shop.slug,
        districtSlug: p.shop.district.slug,
      })),
      navigateTo,
    };
  }
}
