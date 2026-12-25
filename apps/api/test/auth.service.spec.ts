import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from '../src/modules/auth/auth.service';
import type { OtpService } from '../src/modules/auth/otp.service';
import type { PrismaService } from '../src/prisma/prisma.service';

describe('AuthService', () => {
  const mockConfig = {
    get: jest.fn((key: string) => {
      if (key === 'JWT_ACCESS_SECRET') return 'test_access_secret_12345678901234567890';
      if (key === 'JWT_ACCESS_TTL') return '15m';
      if (key === 'JWT_REFRESH_TTL_DAYS') return 30;
      return undefined;
    }),
  } as unknown as ConfigService;

  const mockJwt = {
    signAsync: jest.fn().mockResolvedValue('signed-access-jwt'),
  } as unknown as JwtService;

  const mockOtp = {
    normalizeBdPhone: jest.fn((p: string) => p.replace(/^\+?88/, '')),
    verifyOtp: jest.fn(),
  } as unknown as OtpService;

  function makePrisma() {
    return {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      refreshToken: {
        create: jest.fn().mockResolvedValue({ id: 'rt-1' }),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
  }

  it('registers a new customer and returns token bundle', async () => {
    const prisma = makePrisma();
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({
      id: 'u-1',
      ...data,
      status: 'ACTIVE',
      coinBalance: 0,
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
    }));

    const svc = new AuthService(prisma as unknown as PrismaService, mockJwt, mockConfig, mockOtp);
    const bundle = await svc.register({
      name: 'Ayesha',
      email: 'Ayesha@Example.com',
      password: 'Password123',
      locale: 'en',
    });

    expect(bundle.auth.accessToken).toBe('signed-access-jwt');
    expect(bundle.auth.user.email).toBe('ayesha@example.com');
    expect(bundle.auth.user.role).toBe('CUSTOMER');
    expect(bundle.refreshToken.length).toBeGreaterThan(20);
    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
  });

  it('rejects duplicate email registration with ConflictException', async () => {
    const prisma = makePrisma();
    prisma.user.findFirst.mockResolvedValue({ email: 'taken@example.com', phone: null });
    const svc = new AuthService(prisma as unknown as PrismaService, mockJwt, mockConfig, mockOtp);

    await expect(
      svc.register({
        name: 'Dup',
        email: 'taken@example.com',
        password: 'Password123',
        locale: 'en',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects login with wrong password', async () => {
    const prisma = makePrisma();
    const passwordHash = await bcrypt.hash('Correct123', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: 'u-1',
      email: 'u@example.com',
      passwordHash,
      status: 'ACTIVE',
    });
    const svc = new AuthService(prisma as unknown as PrismaService, mockJwt, mockConfig, mockOtp);

    await expect(svc.login({ email: 'u@example.com', password: 'WrongPassword' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('revokes all sessions when a rotated refresh token is replayed', async () => {
    const prisma = makePrisma();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-old',
      userId: 'u-1',
      revokedAt: new Date('2026-01-01'),
      expiresAt: new Date('2027-01-01'),
      user: { id: 'u-1', status: 'ACTIVE' },
    });
    const svc = new AuthService(prisma as unknown as PrismaService, mockJwt, mockConfig, mockOtp);

    await expect(svc.refresh('replayed-token')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u-1', revokedAt: null } }),
    );
  });
});
