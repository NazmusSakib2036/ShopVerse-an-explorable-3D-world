import { z } from 'zod';
import { SEASONAL_THEMES, WEATHER_MODES } from './enums';

export const sellerRegisterSchema = z.object({
  businessName: z.string().trim().min(2).max(150),
  tradeLicenseNo: z.string().trim().max(100).optional(),
  payoutMethod: z.enum(['bKash', 'Nagad', 'Bank']).default('bKash'),
  payoutNumber: z.string().trim().min(6).max(64),
});
export type SellerRegisterInput = z.infer<typeof sellerRegisterSchema>;

export const createShopSchema = z.object({
  districtId: z.string().min(1),
  templateId: z.string().min(1),
  slug: z.string().trim().regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, or dashes').min(2).max(120),
  nameEn: z.string().trim().min(2).max(150),
  nameBn: z.string().trim().min(2).max(150),
  descriptionEn: z.string().trim().max(1000).optional(),
  descriptionBn: z.string().trim().max(1000).optional(),
});
export type CreateShopInput = z.infer<typeof createShopSchema>;

export const createProductSchema = z.object({
  shopId: z.string().min(1),
  categoryId: z.string().min(1),
  slug: z.string().trim().regex(/^[a-z0-9-]+$/).min(2).max(150),
  nameEn: z.string().trim().min(2).max(180),
  nameBn: z.string().trim().min(2).max(180),
  descriptionEn: z.string().trim().min(5).max(2000),
  descriptionBn: z.string().trim().min(5).max(2000),
  basePrice: z.number().positive(),
  comparePrice: z.number().positive().optional().nullable(),
  sku: z.string().trim().min(2).max(100),
  variantTitle: z.string().trim().min(1).max(120).default('Standard'),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#6366f1'),
  initialStock: z.number().int().min(0).default(10),
  arEnabled: z.boolean().default(false),
  modelAssetId: z.string().optional().nullable(),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateInventorySchema = z.object({
  quantityOnHand: z.number().int().min(0).max(100000),
  lowStockThreshold: z.number().int().min(0).max(1000).optional(),
});

export const adminWorldObjectSchema = z.object({
  districtId: z.string().min(1),
  shopId: z.string().optional().nullable(),
  assetId: z.string().optional().nullable(),
  type: z.enum(['SHOP_BUILDING', 'PROP', 'NPC', 'PORTAL', 'KIOSK', 'DECORATION', 'TREASURE_CHEST', 'LIGHT', 'SIGN']),
  label: z.string().trim().min(1).max(120),
  posX: z.number().min(-500).max(500),
  posY: z.number().min(-50).max(200),
  posZ: z.number().min(-500).max(500),
  rotX: z.number().min(-Math.PI * 2).max(Math.PI * 2).default(0),
  rotY: z.number().min(-Math.PI * 2).max(Math.PI * 2).default(0),
  rotZ: z.number().min(-Math.PI * 2).max(Math.PI * 2).default(0),
  scaleX: z.number().min(0.1).max(20).default(1),
  scaleY: z.number().min(0.1).max(20).default(1),
  scaleZ: z.number().min(0.1).max(20).default(1),
  properties: z.record(z.unknown()).optional().nullable(),
  isVisible: z.boolean().default(true),
});
export type AdminWorldObjectInput = z.infer<typeof adminWorldObjectSchema>;

export const adminWorldSettingsSchema = z.object({
  seasonalTheme: z.enum(SEASONAL_THEMES).optional(),
  weatherMode: z.enum(WEATHER_MODES).optional(),
  timeOfDayHour: z.number().min(0).max(23.99).nullable().optional(),
  autoDayNight: z.boolean().optional(),
});

export const adminCouponSchema = z.object({
  code: z.string().trim().min(2).max(48),
  type: z.enum(['PERCENTAGE', 'FIXED', 'FREE_SHIPPING']),
  value: z.number().min(0),
  minOrderAmount: z.number().min(0).default(0),
  maxDiscountAmt: z.number().positive().optional().nullable(),
  usageLimit: z.number().int().positive().optional().nullable(),
  perUserLimit: z.number().int().positive().default(1),
  startsAt: z.string(),
  endsAt: z.string(),
});

export const adminBannerSchema = z.object({
  districtId: z.string().optional().nullable(),
  shopId: z.string().optional().nullable(),
  titleEn: z.string().trim().min(2).max(150),
  titleBn: z.string().trim().min(2).max(150),
  linkUrl: z.string().trim().max(512).optional().nullable(),
  placement: z.enum(['PLAZA_BILLBOARD', 'DISTRICT_ENTRY', 'HOME_2D']).default('PLAZA_BILLBOARD'),
  isActive: z.boolean().default(true),
});

export const adminSellerStatusSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']),
  commissionRatePct: z.number().min(0).max(50).optional(),
});

export const adminOrderStatusSchema = z.object({
  status: z.enum(['PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED']),
  trackingCode: z.string().trim().max(100).optional(),
  note: z.string().trim().max(255).optional(),
});

export const presignAssetSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  mimeType: z.enum(['model/gltf-binary', 'image/png', 'image/jpeg', 'image/webp']),
  sizeBytes: z.number().int().positive().max(25 * 1024 * 1024), // 25 MB max
  type: z.enum(['MODEL_GLB', 'IMAGE']),
});
