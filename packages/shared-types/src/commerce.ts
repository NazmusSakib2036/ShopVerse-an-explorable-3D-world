import { z } from 'zod';
import { PAYMENT_PROVIDERS, type PaymentProvider } from './enums';

export const addToCartSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(20),
});
export type AddToCartInput = z.infer<typeof addToCartSchema>;

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(20),
});
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;

export const mergeCartSchema = z.object({
  items: z.array(addToCartSchema).max(50),
});
export type MergeCartInput = z.infer<typeof mergeCartSchema>;

export const applyCouponSchema = z.object({
  code: z.string().trim().min(2).max(48),
});
export type ApplyCouponInput = z.infer<typeof applyCouponSchema>;

export const shippingQuoteSchema = z.object({
  division: z.string().trim().min(2).max(60),
  subtotal: z.number().min(0),
  weightGrams: z.number().min(0).default(500),
});
export type ShippingQuoteInput = z.infer<typeof shippingQuoteSchema>;

export const checkoutSchema = z.object({
  addressId: z.string().min(1),
  paymentProvider: z.enum(PAYMENT_PROVIDERS),
  couponCode: z.string().trim().max(48).optional(),
  notes: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().trim().min(8).max(120),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const refundRequestSchema = z.object({
  reason: z.string().trim().min(5).max(1000),
  amount: z.number().positive().optional(),
});
export type RefundRequestInput = z.infer<typeof refundRequestSchema>;

export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(150).optional(),
  body: z.string().trim().min(5).max(2000),
});
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export const wishlistToggleSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional(),
});

export interface CartItemDto {
  id: string;
  productId: string;
  productSlug: string;
  productNameEn: string;
  productNameBn: string;
  variantId: string;
  variantTitle: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  stockAvailable: number;
  colorHex: string | null;
}

export interface CartDto {
  id: string;
  items: CartItemDto[];
  subtotal: number;
  discountTotal: number;
  appliedCouponCode: string | null;
  itemCount: number;
}

export interface PaymentInitResult {
  paymentId: string;
  provider: PaymentProvider;
  status: string;
  redirectUrl: string | null;
  sandboxSignature?: string;
  externalTxnId?: string;
  instructions?: string;
}

export interface ProductDetailDto {
  id: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  basePrice: number;
  comparePrice: number | null;
  arEnabled: boolean;
  ratingAvg: number;
  reviewCount: number;
  shop: {
    id: string;
    slug: string;
    nameEn: string;
    nameBn: string;
  };
  district: {
    slug: string;
    nameEn: string;
    nameBn: string;
    accentColor: string;
  };
  variants: {
    id: string;
    sku: string;
    title: string;
    attributes: Record<string, unknown>;
    price: number;
    comparePrice: number | null;
    stockAvailable: number;
  }[];
  reviews: {
    id: string;
    rating: number;
    title: string | null;
    body: string;
    isVerifiedPurchase: boolean;
    authorName: string;
    createdAt: string;
  }[];
}
