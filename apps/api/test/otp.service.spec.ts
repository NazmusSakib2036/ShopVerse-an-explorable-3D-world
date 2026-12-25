import { BadRequestException, HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { OtpService } from '../src/modules/auth/otp.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { RedisService } from '../src/redis/redis.service';

describe('OtpService', () => {
  const mockConfig = {
    get: jest.fn((key: string) => {
      if (key === 'OTP_PEPPER') return 'test_pepper_123456';
      if (key === 'NODE_ENV') return 'development';
      return undefined;
    }),
  } as unknown as ConfigService;

  function makeRedis() {
    const store = new Map<string, string>();
    return {
      get: jest.fn(async (k: string) => store.get(k) ?? null),
      set: jest.fn(async (k: string, v: string) => {
        store.set(k, v);
      }),
      incr: jest.fn(async (k: string) => {
        const next = Number(store.get(k) ?? '0') + 1;
        store.set(k, String(next));
        return next;
      }),
      del: jest.fn(async (k: string) => {
        store.delete(k);
      }),
    };
  }

  it('normalizes Bangladesh phone numbers cleanly', () => {
    const svc = new OtpService({} as PrismaService, makeRedis() as unknown as RedisService, mockConfig);
    expect(svc.normalizeBdPhone('+8801712345678')).toBe('01712345678');
    expect(svc.normalizeBdPhone('8801912345678')).toBe('01912345678');
    expect(svc.normalizeBdPhone('01812345678')).toBe('01812345678');
  });

  it('enforces 60s cooldown on repeated OTP requests', async () => {
    const redis = makeRedis();
    const prisma = {
      otpVerification: { create: jest.fn().mockResolvedValue({ id: 'o-1' }) },
    };
    const svc = new OtpService(prisma as unknown as PrismaService, redis as unknown as RedisService, mockConfig);

    const first = await svc.requestOtp('01712345678', 'LOGIN');
    expect(first.sent).toBe(true);
    expect(first.devPreviewCode).toMatch(/^\d{6}$/);

    await expect(svc.requestOtp('01712345678', 'LOGIN')).rejects.toBeInstanceOf(HttpException);
  });

  it('verifies matching OTP and increments attempts on mismatch', async () => {
    const code = '654321';
    const hash = createHash('sha256').update('test_pepper_123456:01712345678:LOGIN:654321').digest('hex');
    const prisma = {
      otpVerification: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'otp-1',
          codeHash: hash,
          attempts: 0,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const svc = new OtpService(prisma as unknown as PrismaService, makeRedis() as unknown as RedisService, mockConfig);

    await expect(svc.verifyOtp('01712345678', 'LOGIN', '000000')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.otpVerification.update).toHaveBeenCalledWith({
      where: { id: 'otp-1' },
      data: { attempts: { increment: 1 } },
    });

    const verifiedPhone = await svc.verifyOtp('01712345678', 'LOGIN', code);
    expect(verifiedPhone).toBe('01712345678');
  });
});
