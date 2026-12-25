import { PrismaClient, ProductStatus, QuestType, RewardType, WorldObjectType } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Phase 5 districts, shops, products, quests & flash sale...');

  const seller = await prisma.seller.findFirst();
  if (!seller) throw new Error('Run base seed first (no seller found).');

  const templates = await prisma.shopTemplate.findMany();
  const tplBySlug = new Map(templates.map((t) => [t.slug, t.id]));
  const fallbackTpl = templates[0].id;

  const extraDistricts = [
    {
      slug: 'electronics',
      catSlug: 'electronics',
      catEn: 'Electronics',
      catBn: 'ইলেকট্রনিক্স',
      tpl: 'tech-flagship',
      shopSlug: 'pulse-tech-lab',
      shopEn: 'Pulse Tech Lab',
      shopBn: 'পালস টেক ল্যাব',
      descEn: 'Flagship audio, smart wearables, and creator gear.',
      descBn: 'ফ্ল্যাগশিপ অডিও, স্মার্ট ওয়াচ ও ক্রিয়েটর গিয়ার।',
      color: '#3b82f6',
      products: [
        { slug: 'nova-anc-headphones', nameEn: 'Nova ANC Headphones', nameBn: 'নোভা এএনসি হেডফোন', price: 6900, sku: 'NAH-01' },
        { slug: 'orbit-smart-watch', nameEn: 'Orbit Smart Watch', nameBn: 'অরবিট স্মার্ট ওয়াচ', price: 5400, sku: 'OSW-01' },
      ],
    },
    {
      slug: 'home',
      catSlug: 'home-living',
      catEn: 'Home & Living',
      catBn: 'হোম ও লিভিং',
      tpl: 'warm-atelier',
      shopSlug: 'haven-living-studio',
      shopEn: 'Haven Living Studio',
      shopBn: 'হেভেন লিভিং স্টুডিও',
      descEn: 'Minimalist furniture, lamps, and AR-ready decor.',
      descBn: 'মিনিমালিস্ট ফার্নিচার, ল্যাম্প ও এআর ডেকোর।',
      color: '#10b981',
      products: [
        { slug: 'nordic-accent-chair', nameEn: 'Nordic Accent Chair', nameBn: 'নর্ডিক অ্যাকসেন্ট চেয়ার', price: 12500, sku: 'NAC-01' },
        { slug: 'amber-table-lamp', nameEn: 'Amber Table Lamp', nameBn: 'অ্যাম্বার টেবিল ল্যাম্প', price: 2400, sku: 'ATL-01' },
      ],
    },
    {
      slug: 'books',
      catSlug: 'books',
      catEn: 'Books',
      catBn: 'বই',
      tpl: 'warm-atelier',
      shopSlug: 'pathok-corner',
      shopEn: 'Pathok Corner',
      shopBn: 'পাঠক কর্নার',
      descEn: 'Bangla classics, design monographs, and reading essentials.',
      descBn: 'বাংলা ক্লাসিক, ডিজাইন বই ও পাঠক সামগ্রী।',
      color: '#f59e0b',
      products: [
        { slug: 'architecture-of-dhaka', nameEn: 'Architecture of Dhaka', nameBn: 'ঢাকার স্থাপত্যকলা', price: 1150, sku: 'AOD-01' },
        { slug: 'webgl-craft-handbook', nameEn: 'WebGL Craft Handbook', nameBn: 'ওয়েবজিএল হ্যান্ডবুক', price: 1650, sku: 'WCH-01' },
      ],
    },
    {
      slug: 'food',
      catSlug: 'food',
      catEn: 'Food & Gourmet',
      catBn: 'খাবার ও গুরমে',
      tpl: 'modern-boutique',
      shopSlug: 'bean-spice-bazaar',
      shopEn: 'Bean & Spice Bazaar',
      shopBn: 'বিন অ্যান্ড স্পাইস বাজার',
      descEn: 'Small-batch coffee, Sundarban honey, and artisan bakery.',
      descBn: 'কফি, সুন্দরবনের খাঁটি মধু ও বেকারি।',
      color: '#f97316',
      products: [
        { slug: 'sundarban-wild-honey', nameEn: 'Sundarban Wild Honey', nameBn: 'সুন্দরবনের বন্য মধু', price: 950, sku: 'SWH-01' },
        { slug: 'roastery-reserve-beans', nameEn: 'Roastery Reserve Beans', nameBn: 'রোস্টারি রিজার্ভ কফি', price: 1350, sku: 'RRB-01' },
      ],
    },
    {
      slug: 'gaming',
      catSlug: 'gaming',
      catEn: 'Gaming',
      catBn: 'গেমিং',
      tpl: 'tech-flagship',
      shopSlug: 'neon-arcade-gear',
      shopEn: 'Neon Arcade Gear',
      shopBn: 'নিয়ন আর্কেড গিয়ার',
      descEn: 'Mechanical keyboards, pro mice, and RGB desk setups.',
      descBn: 'মেকানিক্যাল কিবোর্ড, প্রো মাউস ও আরজিবি সেটআপ।',
      color: '#8b5cf6',
      products: [
        { slug: 'phantom-mech-keyboard', nameEn: 'Phantom Mech Keyboard', nameBn: 'ফ্যান্টম মেকানিক্যাল কিবোর্ড', price: 5800, sku: 'PMK-01' },
        { slug: 'aero-wireless-mouse', nameEn: 'Aero Wireless Mouse', nameBn: 'অ্যারো ওয়্যারলেস মাউস', price: 3200, sku: 'AWM-01' },
      ],
    },
  ];

  let flashProductId: string | null = null;
  let flashVariantId: string | null = null;

  for (const d of extraDistricts) {
    const district = await prisma.district.findUnique({ where: { slug: d.slug } });
    if (!district) continue;

    const category = await prisma.category.upsert({
      where: { slug: d.catSlug },
      update: {},
      create: { slug: d.catSlug, nameEn: d.catEn, nameBn: d.catBn, sortOrder: district.sortOrder },
    });

    const shop = await prisma.shop.upsert({
      where: { slug: d.shopSlug },
      update: {},
      create: {
        sellerId: seller.id,
        districtId: district.id,
        templateId: tplBySlug.get(d.tpl) ?? fallbackTpl,
        slug: d.shopSlug,
        nameEn: d.shopEn,
        nameBn: d.shopBn,
        descriptionEn: d.descEn,
        descriptionBn: d.descBn,
        doorX: 0,
        doorY: 0,
        doorZ: 4,
        ratingAvg: 4.9,
        reviewCount: 24,
      },
    });

    const existingObj = await prisma.worldObject.count({ where: { districtId: district.id } });
    if (existingObj === 0) {
      await prisma.worldObject.create({
        data: {
          districtId: district.id,
          shopId: shop.id,
          type: WorldObjectType.SHOP_BUILDING,
          label: d.shopEn,
          posX: 0,
          posY: 0,
          posZ: -4,
          properties: { color: d.color },
        },
      });
    }

    for (const p of d.products) {
      const product = await prisma.product.upsert({
        where: { slug: p.slug },
        update: {},
        create: {
          shopId: shop.id,
          sellerId: seller.id,
          categoryId: category.id,
          slug: p.slug,
          nameEn: p.nameEn,
          nameBn: p.nameBn,
          descriptionEn: `${p.nameEn} available inside ${d.shopEn} (${d.catEn}).`,
          descriptionBn: `${d.shopBn}-এ পাওয়া যাচ্ছে ${p.nameBn}।`,
          basePrice: p.price,
          comparePrice: Math.round(p.price * 1.18),
          status: ProductStatus.ACTIVE,
          arEnabled: d.slug === 'home' || d.slug === 'electronics',
          ratingAvg: 4.8,
          reviewCount: 14,
        },
      });

      const variant = await prisma.productVariant.upsert({
        where: { sku: p.sku },
        update: {},
        create: {
          productId: product.id,
          sku: p.sku,
          title: 'Standard Edition',
          attributes: { color: d.color },
          price: p.price,
          comparePrice: Math.round(p.price * 1.18),
          weightGrams: 550,
        },
      });

      await prisma.inventory.upsert({
        where: { variantId: variant.id },
        update: {},
        create: { variantId: variant.id, quantityOnHand: 30, quantityReserved: 0 },
      });

      if (!flashProductId && p.slug === 'nova-anc-headphones') {
        flashProductId = product.id;
        flashVariantId = variant.id;
      }
    }
  }

  // Extra Treasure Hunt Quest + Coins Reward
  const huntReward =
    (await prisma.reward.findFirst({ where: { titleEn: 'Treasure Hunter Coins' } })) ??
    (await prisma.reward.create({
      data: {
        type: RewardType.COINS,
        titleEn: 'Treasure Hunter Coins',
        titleBn: 'ট্রেজার হান্টার কয়েন',
        coinAmount: 250,
      },
    }));

  await prisma.quest.upsert({
    where: { code: 'treasure-hunt-plaza' },
    update: {},
    create: {
      code: 'treasure-hunt-plaza',
      type: QuestType.TREASURE_HUNT,
      titleEn: 'Find the Central Plaza Treasure',
      titleBn: 'সেন্ট্রাল প্লাজার ট্রেজার খুঁজুন',
      descEn: 'Claim the golden chest hidden in ShopVerse Central Plaza for 250 coins.',
      descBn: '২৫০ কয়েন জিততে সেন্ট্রাল প্লাজার গোল্ডেন ট্রেজার চেস্ট সংগ্রহ করুন।',
      targetCount: 1,
      criteria: { treasureKey: 'plaza-chest-1' },
      rewardId: huntReward.id,
    },
  });

  // Active Flash Sale in Central Plaza
  const existingFlash = await prisma.flashSale.findFirst({ where: { titleEn: 'Plaza Flash Hour' } });
  if (!existingFlash && flashProductId && flashVariantId) {
    await prisma.flashSale.create({
      data: {
        titleEn: 'Plaza Flash Hour',
        titleBn: 'প্লাজা ফ্ল্যাশ আওয়ার',
        startsAt: new Date(Date.now() - 60_000),
        endsAt: new Date(Date.now() + 24 * 3600 * 1000),
        isActive: true,
        items: {
          create: {
            productId: flashProductId,
            variantId: flashVariantId,
            salePrice: 4990,
            quota: 15,
            soldCount: 3,
          },
        },
      },
    });
  }

  console.log('Phase 5 seed complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
