import { PrismaClient, UserRole, SellerStatus, ProductStatus, WorldObjectType, CouponType, QuestType, RewardType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding ShopVerse database...');

  // 1. Global world settings
  await prisma.worldSetting.upsert({
    where: { id: 'global' },
    update: {},
    create: {
      id: 'global',
      seasonalTheme: 'DEFAULT',
      weatherMode: 'CLEAR',
      autoDayNight: true,
    },
  });

  // 2. Demo Users (Admin, Seller, Customer)
  const adminHash = await bcrypt.hash('Admin1234!', 12);
  const sellerHash = await bcrypt.hash('Seller1234!', 12);
  const customerHash = await bcrypt.hash('Customer1234!', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@shopverse.local' },
    update: {},
    create: {
      email: 'admin@shopverse.local',
      phone: '01700000001',
      name: 'ShopVerse Admin',
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
      avatarConfig: {
        skinTone: '#d9a074',
        hairColor: '#1f2937',
        outfitColor: '#0f172a',
        accentColor: '#38bdf8',
        style: 'futuristic',
      },
    },
  });

  const sellerUser = await prisma.user.upsert({
    where: { email: 'seller@shopverse.local' },
    update: {},
    create: {
      email: 'seller@shopverse.local',
      phone: '01700000002',
      name: 'Aarav Boutique Owner',
      passwordHash: sellerHash,
      role: UserRole.SELLER,
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
      avatarConfig: {
        skinTone: '#c68b59',
        hairColor: '#292524',
        outfitColor: '#be185d',
        accentColor: '#fbbf24',
        style: 'festive',
      },
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: 'customer@shopverse.local' },
    update: {},
    create: {
      email: 'customer@shopverse.local',
      phone: '01700000003',
      name: 'Nadia Rahman',
      passwordHash: customerHash,
      role: UserRole.CUSTOMER,
      coinBalance: 250,
      emailVerifiedAt: new Date(),
      avatarConfig: {
        skinTone: '#d49a6a',
        hairColor: '#1c1917',
        outfitColor: '#4f46e5',
        accentColor: '#34d399',
        style: 'casual',
      },
    },
  });

  // Default address for customer
  const existingAddr = await prisma.address.findFirst({ where: { userId: customer.id } });
  if (!existingAddr) {
    await prisma.address.create({
      data: {
        userId: customer.id,
        label: 'Home',
        recipientName: 'Nadia Rahman',
        phone: '01700000003',
        division: 'Dhaka',
        district: 'Dhaka',
        area: 'Banani',
        streetAddress: 'House 24, Road 11, Block F',
        postalCode: '1213',
        isDefault: true,
      },
    });
  }

  // Seller profile
  const seller = await prisma.seller.upsert({
    where: { userId: sellerUser.id },
    update: {},
    create: {
      userId: sellerUser.id,
      businessName: 'Aarav Fashion House',
      tradeLicenseNo: 'TRAD/DNCC/001234/2026',
      commissionRatePct: 8.5,
      payoutMethod: 'bKash',
      payoutAccount: { number: '01700000002' },
      status: SellerStatus.APPROVED,
      verifiedAt: new Date(),
    },
  });

  // 3. Six Core Districts
  const districtData = [
    {
      slug: 'fashion',
      nameEn: 'Fashion District',
      nameBn: 'ফ্যাশন জেলা',
      descriptionEn: 'Boutiques, designer wear, heritage muslin, and streetwear studios.',
      descriptionBn: 'বুটিক, ডিজাইনার পোশাক, ঐতিহ্যবাহী মসলিন ও স্ট্রিটওয়্যার স্টুডিও।',
      accentColor: '#ec4899',
      sortOrder: 1,
      spawnX: 0,
      spawnY: 0,
      spawnZ: 28,
      boundsRadius: 48,
    },
    {
      slug: 'electronics',
      nameEn: 'Electronics Hub',
      nameBn: 'ইলেকট্রনিক্স হাব',
      descriptionEn: 'Flagship phones, audio gear, smart home tech, and creator rigs.',
      descriptionBn: 'ফ্ল্যাগশিপ ফোন, অডিও গিয়ার, স্মার্ট হোম টেক ও ক্রিয়েটর রিগ।',
      accentColor: '#3b82f6',
      sortOrder: 2,
      spawnX: 90,
      spawnY: 0,
      spawnZ: 28,
      boundsRadius: 48,
    },
    {
      slug: 'home',
      nameEn: 'Home & Living',
      nameBn: 'হোম ও লিভিং',
      descriptionEn: 'Scandinavian furniture, warm lighting, and AR-ready decor.',
      descriptionBn: 'আধুনিক ফার্নিচার, লাইটিং ও এআর-রেডি ঘর সাজানোর পণ্য।',
      accentColor: '#10b981',
      sortOrder: 3,
      spawnX: 180,
      spawnY: 0,
      spawnZ: 28,
      boundsRadius: 48,
    },
    {
      slug: 'books',
      nameEn: 'Book Quarter',
      nameBn: 'বই পাড়া',
      descriptionEn: 'Bangla classics, tech manuals, stationery, and cozy reading cafes.',
      descriptionBn: 'বাংলা ক্লাসিক, টেক বই, স্টেশনারি ও পড়ার ক্যাফে।',
      accentColor: '#f59e0b',
      sortOrder: 4,
      spawnX: 270,
      spawnY: 0,
      spawnZ: 28,
      boundsRadius: 48,
    },
    {
      slug: 'food',
      nameEn: 'Gourmet Market',
      nameBn: 'খাবার বাজার',
      descriptionEn: 'Artisan coffee, organic pantry goods, bakery treats, and spices.',
      descriptionBn: 'আর্টিসান কফি, অর্গানিক পণ্য, বেকারি ও দেশি মসলা।',
      accentColor: '#f97316',
      sortOrder: 5,
      spawnX: 360,
      spawnY: 0,
      spawnZ: 28,
      boundsRadius: 48,
    },
    {
      slug: 'gaming',
      nameEn: 'Gaming Arcade',
      nameBn: 'গেমিং আর্কেড',
      descriptionEn: 'Mechanical keyboards, consoles, neon rigs, and collectible merch.',
      descriptionBn: 'মেকানিক্যাল কিবোর্ড, কনসোল, নিয়ন রিগ ও কালেক্টিবল মার্চ।',
      accentColor: '#8b5cf6',
      sortOrder: 6,
      spawnX: 450,
      spawnY: 0,
      spawnZ: 28,
      boundsRadius: 48,
    },
  ];

  const districts = new Map<string, string>();
  for (const d of districtData) {
    const row = await prisma.district.upsert({
      where: { slug: d.slug },
      update: { nameEn: d.nameEn, nameBn: d.nameBn, accentColor: d.accentColor, sortOrder: d.sortOrder },
      create: d,
    });
    districts.set(d.slug, row.id);
  }

  // 4. Shop Templates
  const templates = [
    {
      slug: 'modern-boutique',
      nameEn: 'Modern Boutique',
      nameBn: 'মডার্ন বুটিক',
      themeConfig: { primary: '#ec4899', roof: '#fdf2f8', trim: '#1f2937', interior: 'marble-light', shelfCount: 6 },
    },
    {
      slug: 'tech-flagship',
      nameEn: 'Tech Flagship',
      nameBn: 'টেক ফ্ল্যাগশিপ',
      themeConfig: { primary: '#3b82f6', roof: '#0f172a', trim: '#38bdf8', interior: 'glass-studio', shelfCount: 6 },
    },
    {
      slug: 'warm-atelier',
      nameEn: 'Warm Atelier',
      nameBn: 'ওয়ার্ম অ্যাটেলিয়ার',
      themeConfig: { primary: '#d97706', roof: '#fffbeb', trim: '#78350f', interior: 'oak-warm', shelfCount: 6 },
    },
  ];

  const templateIds = new Map<string, string>();
  for (const t of templates) {
    const row = await prisma.shopTemplate.upsert({
      where: { slug: t.slug },
      update: {},
      create: t,
    });
    templateIds.set(t.slug, row.id);
  }

  // 5. Camera Paths (Cinematic Intro + Full Scroll Journey)
  await prisma.cameraPath.upsert({
    where: { slug: 'cinematic-intro' },
    update: {},
    create: {
      slug: 'cinematic-intro',
      name: 'Sky to Central Plaza Intro',
      purpose: 'INTRO',
      durationSec: 4.5,
      controlPoints: [
        { pos: [0, 58, 78], target: [0, 2, 0], fov: 50, t: 0 },
        { pos: [14, 24, 48], target: [0, 3, 2], fov: 46, t: 0.45 },
        { pos: [0, 8.5, 32], target: [0, 3, 0], fov: 45, t: 1 },
      ],
    },
  });

  await prisma.cameraPath.upsert({
    where: { slug: 'district-scroll-journey' },
    update: {},
    create: {
      slug: 'district-scroll-journey',
      name: 'Main 6-District Scroll Journey',
      purpose: 'SCROLL_JOURNEY',
      durationSec: 12,
      controlPoints: [
        { pos: [0, 8.5, 32], target: [0, 3, 0], fov: 45, t: 0.0 },
        { pos: [90, 9.5, 34], target: [90, 3, 0], fov: 45, t: 0.2 },
        { pos: [180, 9.0, 33], target: [180, 3, 0], fov: 45, t: 0.4 },
        { pos: [270, 8.5, 32], target: [270, 3, 0], fov: 45, t: 0.6 },
        { pos: [360, 9.0, 34], target: [360, 3, 0], fov: 45, t: 0.8 },
        { pos: [450, 9.5, 34], target: [450, 3, 0], fov: 45, t: 1.0 },
      ],
    },
  });

  // 6. Shipping Zones (Bangladesh)
  const existingZones = await prisma.shippingZone.count();
  if (existingZones === 0) {
    await prisma.shippingZone.createMany({
      data: [
        {
          nameEn: 'Inside Dhaka Metro',
          nameBn: 'ঢাকা মেট্রো',
          regions: ['Dhaka'],
          baseFee: 60,
          perKgFee: 20,
          freeAboveAmt: 3000,
          estimatedDays: '1-2 business days',
        },
        {
          nameEn: 'Outside Dhaka (Nationwide)',
          nameBn: 'ঢাকার বাইরে (সারাদেশ)',
          regions: ['Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur', 'Mymensingh'],
          baseFee: 120,
          perKgFee: 30,
          freeAboveAmt: 5000,
          estimatedDays: '2-5 business days',
        },
      ],
    });
  }

  // 7. Fashion District Categories, Demo Shops & Products
  const fashionCat = await prisma.category.upsert({
    where: { slug: 'fashion' },
    update: {},
    create: { slug: 'fashion', nameEn: 'Fashion', nameBn: 'ফ্যাশন', sortOrder: 1 },
  });

  const fashionDistrictId = districts.get('fashion')!;
  const boutiqueTemplateId = templateIds.get('modern-boutique')!;
  const atelierTemplateId = templateIds.get('warm-atelier')!;

  const shopA = await prisma.shop.upsert({
    where: { slug: 'lumiere-atelier' },
    update: {},
    create: {
      sellerId: seller.id,
      districtId: fashionDistrictId,
      templateId: boutiqueTemplateId,
      slug: 'lumiere-atelier',
      nameEn: 'Lumière Atelier',
      nameBn: 'লুমিয়ের অ্যাটেলিয়ার',
      descriptionEn: 'Contemporary silhouettes crafted with breathable Bangladeshi cotton and silk.',
      descriptionBn: 'বাংলাদেশি সুতি ও সিল্কের আধুনিক ডিজাইনের পোশাক।',
      doorX: -12,
      doorY: 0,
      doorZ: 4,
      ratingAvg: 4.8,
      reviewCount: 42,
    },
  });

  const shopB = await prisma.shop.upsert({
    where: { slug: 'nokshi-heritage' },
    update: {},
    create: {
      sellerId: seller.id,
      districtId: fashionDistrictId,
      templateId: atelierTemplateId,
      slug: 'nokshi-heritage',
      nameEn: 'Nokshi Heritage',
      nameBn: 'নকশী হেরিটেজ',
      descriptionEn: 'Handloom Jamdani, Panjabi collections, and festive accessories.',
      descriptionBn: 'হ্যান্ডলুম জামদানি, পাঞ্জাবি ও উৎসবের এক্সেসরিজ।',
      doorX: 12,
      doorY: 0,
      doorZ: 4,
      ratingAvg: 4.9,
      reviewCount: 68,
    },
  });

  // Seed world objects for the two Fashion shops if none exist
  const existingObjs = await prisma.worldObject.count({ where: { districtId: fashionDistrictId } });
  if (existingObjs === 0) {
    await prisma.worldObject.createMany({
      data: [
        {
          districtId: fashionDistrictId,
          shopId: shopA.id,
          type: WorldObjectType.SHOP_BUILDING,
          label: 'Lumière Atelier',
          posX: -12,
          posY: 0,
          posZ: -4,
          rotY: 0.15,
          properties: { color: '#ec4899', roofColor: '#fdf2f8', style: 'boutique' },
        },
        {
          districtId: fashionDistrictId,
          shopId: shopB.id,
          type: WorldObjectType.SHOP_BUILDING,
          label: 'Nokshi Heritage',
          posX: 12,
          posY: 0,
          posZ: -4,
          rotY: -0.15,
          properties: { color: '#d97706', roofColor: '#fffbeb', style: 'atelier' },
        },
      ],
    });
  }

  // Demo products in Fashion District
  const demoProducts = [
    {
      slug: 'dhakai-silk-tunic',
      shopId: shopA.id,
      nameEn: 'Dhakai Silk Tunic',
      nameBn: 'ঢাকাই সিল্ক টিউনিক',
      descriptionEn: 'Lightweight hand-finished silk tunic with subtle metallic trim.',
      descriptionBn: 'হালকা ও আরামদায়ক হ্যান্ড-ফিনিশড সিল্ক টিউনিক।',
      basePrice: 3450,
      comparePrice: 3950,
      skuPrefix: 'DST',
      color: '#ec4899',
    },
    {
      slug: 'urban-linen-jacket',
      shopId: shopA.id,
      nameEn: 'Urban Linen Jacket',
      nameBn: 'আরবান লিনেন জ্যাকেট',
      descriptionEn: 'Tailored breathable linen layer suited for Dhaka evenings.',
      descriptionBn: 'আরামদায়ক ব্রিদেবল লিনেন জ্যাকেট।',
      basePrice: 4800,
      comparePrice: null,
      skuPrefix: 'ULJ',
      color: '#1e293b',
    },
    {
      slug: 'jamdani-festive-shawl',
      shopId: shopB.id,
      nameEn: 'Jamdani Festive Shawl',
      nameBn: 'জামদানি উৎসব শাল',
      descriptionEn: 'Artisan-woven Jamdani motif shawl crafted for Eid and Pohela Boishakh.',
      descriptionBn: 'ঈদ ও পহেলা বৈশাখের জন্য হাতে বোনা জামদানি শাল।',
      basePrice: 5200,
      comparePrice: 6000,
      skuPrefix: 'JFS',
      color: '#d97706',
    },
  ];

  for (const p of demoProducts) {
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        shopId: p.shopId,
        sellerId: seller.id,
        categoryId: fashionCat.id,
        slug: p.slug,
        nameEn: p.nameEn,
        nameBn: p.nameBn,
        descriptionEn: p.descriptionEn,
        descriptionBn: p.descriptionBn,
        basePrice: p.basePrice,
        comparePrice: p.comparePrice,
        status: ProductStatus.ACTIVE,
        arEnabled: true,
        ratingAvg: 4.8,
        reviewCount: 12,
      },
    });

    for (const size of ['M', 'L']) {
      const sku = `${p.skuPrefix}-${size}`;
      const variant = await prisma.productVariant.upsert({
        where: { sku },
        update: {},
        create: {
          productId: product.id,
          sku,
          title: `Standard / ${size}`,
          attributes: { color: p.color, size },
          price: p.basePrice,
          comparePrice: p.comparePrice,
          weightGrams: 450,
        },
      });
      await prisma.inventory.upsert({
        where: { variantId: variant.id },
        update: {},
        create: {
          variantId: variant.id,
          quantityOnHand: 25,
          quantityReserved: 0,
          lowStockThreshold: 5,
        },
      });
    }
  }

  // 8. Sample Coupon + Reward + Daily Quest
  const welcomeCoupon = await prisma.coupon.upsert({
    where: { code: 'WELCOME10' },
    update: {},
    create: {
      code: 'WELCOME10',
      type: CouponType.PERCENTAGE,
      value: 10,
      minOrderAmount: 1000,
      maxDiscountAmt: 500,
      perUserLimit: 1,
      startsAt: new Date('2026-01-01T00:00:00Z'),
      endsAt: new Date('2027-12-31T23:59:59Z'),
    },
  });

  const existingReward = await prisma.reward.findFirst({ where: { titleEn: 'Explorer Coins Bonus' } });
  const reward = existingReward ?? await prisma.reward.create({
    data: {
      type: RewardType.COINS,
      titleEn: 'Explorer Coins Bonus',
      titleBn: 'এক্সপ্লোরার কয়েন বোনাস',
      coinAmount: 100,
      couponId: welcomeCoupon.id,
    },
  });

  await prisma.quest.upsert({
    where: { code: 'daily-visit-fashion' },
    update: {},
    create: {
      code: 'daily-visit-fashion',
      type: QuestType.DAILY,
      titleEn: 'Visit the Fashion District',
      titleBn: 'ফ্যাশন জেলা ঘুরে আসুন',
      descEn: 'Explore Fashion District and inspect one shop to earn 100 coins.',
      descBn: '১০০ কয়েন জিততে ফ্যাশন জেলা ও একটি দোকান ঘুরে দেখুন।',
      targetCount: 1,
      criteria: { districtSlug: 'fashion' },
      rewardId: reward.id,
    },
  });

  // Audit seed entry
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: 'SEED_DATABASE',
      entityType: 'system',
      entityId: 'shopverse',
      afterJson: { districts: districtData.length, demoUsers: 3 },
    },
  });

  console.log('Seed completed! Demo accounts:');
  console.log('  Admin:    admin@shopverse.local / Admin1234!');
  console.log('  Seller:   seller@shopverse.local / Seller1234!');
  console.log('  Customer: customer@shopverse.local / Customer1234!');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
