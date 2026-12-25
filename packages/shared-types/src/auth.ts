import { z } from 'zod';
import { LOCALES, USER_ROLES, type UserRole, type UserStatus } from './enums';

export const bdPhoneRegex = /^(?:\+?88)?01[3-9]\d{8}$/;

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(191),
  phone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, 'Enter a valid Bangladesh phone number (e.g. 017XXXXXXXX)')
    .optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/\d/, 'Password must include a number'),
  locale: z.enum(LOCALES).default('en'),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email().max(191),
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const otpRequestSchema = z.object({
  target: z.string().trim().regex(bdPhoneRegex, 'Enter a valid Bangladesh mobile number'),
  purpose: z.enum(['LOGIN', 'VERIFY_PHONE']).default('LOGIN'),
});
export type OtpRequestInput = z.infer<typeof otpRequestSchema>;

export const otpVerifySchema = z.object({
  target: z.string().trim().regex(bdPhoneRegex, 'Enter a valid Bangladesh mobile number'),
  purpose: z.enum(['LOGIN', 'VERIFY_PHONE']).default('LOGIN'),
  code: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  name: z.string().trim().min(2).max(120).optional(),
});
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  locale: z.enum(LOCALES).optional(),
  phone: z
    .string()
    .trim()
    .regex(bdPhoneRegex, 'Enter a valid Bangladesh phone number')
    .optional()
    .nullable(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const avatarConfigSchema = z.object({
  skinTone: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  hairColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  outfitColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  style: z.enum(['casual', 'festive', 'futuristic', 'streetwear']),
});
export type AvatarConfig = z.infer<typeof avatarConfigSchema>;

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(60),
  recipientName: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(bdPhoneRegex, 'Enter a valid Bangladesh phone number'),
  division: z.string().trim().min(2).max(60),
  district: z.string().trim().min(2).max(60),
  area: z.string().trim().max(100).optional(),
  streetAddress: z.string().trim().min(5).max(500),
  postalCode: z.string().trim().max(20).optional(),
  isDefault: z.boolean().optional().default(false),
});
export type AddressInput = z.infer<typeof addressSchema>;

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  name: string;
  role: UserRole;
  status: UserStatus;
  locale: string;
  coinBalance: number;
  avatarConfig: AvatarConfig | null;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export interface JwtPayload {
  sub: string;
  role: (typeof USER_ROLES)[number];
  email: string | null;
}
