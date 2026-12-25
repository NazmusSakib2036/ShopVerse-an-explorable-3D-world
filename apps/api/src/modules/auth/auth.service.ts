import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import type {
  AuthResponse,
  AuthUser,
  AvatarConfig,
  JwtPayload,
  LoginInput,
  RegisterInput,
} from '@shopverse/shared-types';
import type { AppEnv } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { OtpService } from './otp.service';

export interface TokenBundle {
  auth: AuthResponse;
  refreshToken: string;
  csrfToken: string;
  refreshExpiresAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<AppEnv, true>,
    private readonly otp: OtpService,
  ) {}

  private hashToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  toAuthUser(user: {
    id: string;
    email: string | null;
    phone: string | null;
    name: string;
    role: 'CUSTOMER' | 'SELLER' | 'ADMIN';
    status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
    locale: string;
    coinBalance: number;
    avatarConfig: unknown;
    emailVerifiedAt: Date | null;
    phoneVerifiedAt: Date | null;
  }): AuthUser {
    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      role: user.role,
      status: user.status,
      locale: user.locale,
      coinBalance: user.coinBalance,
      avatarConfig: (user.avatarConfig as AvatarConfig | null) ?? null,
      emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
      phoneVerifiedAt: user.phoneVerifiedAt?.toISOString() ?? null,
    };
  }

  async issueTokens(
    user: {
      id: string;
      email: string | null;
      phone: string | null;
      name: string;
      role: 'CUSTOMER' | 'SELLER' | 'ADMIN';
      status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
      locale: string;
      coinBalance: number;
      avatarConfig: unknown;
      emailVerifiedAt: Date | null;
      phoneVerifiedAt: Date | null;
    },
    meta?: { ipAddress?: string; deviceInfo?: string },
  ): Promise<TokenBundle> {
    const payload: JwtPayload = { sub: user.id, role: user.role, email: user.email };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
      expiresIn: this.config.get('JWT_ACCESS_TTL', { infer: true }) as never,
    });

    const refreshToken = randomBytes(48).toString('base64url');
    const csrfToken = randomBytes(24).toString('hex');
    const days = this.config.get('JWT_REFRESH_TTL_DAYS', { infer: true });
    const refreshExpiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        deviceInfo: meta?.deviceInfo?.slice(0, 250) ?? null,
        ipAddress: meta?.ipAddress?.slice(0, 60) ?? null,
        expiresAt: refreshExpiresAt,
      },
    });

    return {
      auth: { accessToken, user: this.toAuthUser(user) },
      refreshToken,
      csrfToken,
      refreshExpiresAt,
    };
  }

  async register(input: RegisterInput, meta?: { ipAddress?: string; deviceInfo?: string }): Promise<TokenBundle> {
    const email = input.email.toLowerCase();
    const normalizedPhone = input.phone ? this.otp.normalizeBdPhone(input.phone) : null;

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email },
          ...(normalizedPhone ? [{ phone: normalizedPhone }] : []),
        ],
      },
      select: { email: true, phone: true },
    });

    if (existing) {
      if (existing.email === email) throw new ConflictException('An account with this email already exists');
      throw new ConflictException('An account with this phone number already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await this.prisma.user.create({
      data: {
        name: input.name,
        email,
        phone: normalizedPhone,
        passwordHash,
        locale: input.locale,
        role: 'CUSTOMER',
        lastLoginAt: new Date(),
        avatarConfig: {
          skinTone: '#d49a6a',
          hairColor: '#1f2937',
          outfitColor: '#4f46e5',
          accentColor: '#38bdf8',
          style: 'casual',
        },
      },
    });

    return this.issueTokens(user, meta);
  }

  async login(input: LoginInput, meta?: { ipAddress?: string; deviceInfo?: string }): Promise<TokenBundle> {
    const email = input.email.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is suspended or inactive');
    }

    const ok = await bcrypt.compare(input.password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.issueTokens(user, meta);
  }

  async loginWithOtp(
    target: string,
    code: string,
    name: string | undefined,
    meta?: { ipAddress?: string; deviceInfo?: string },
  ): Promise<TokenBundle> {
    const phone = await this.otp.verifyOtp(target, 'LOGIN', code);
    let user = await this.prisma.user.findUnique({ where: { phone } });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          phone,
          name: name?.trim() || `Explorer ${phone.slice(-4)}`,
          role: 'CUSTOMER',
          phoneVerifiedAt: new Date(),
          lastLoginAt: new Date(),
          avatarConfig: {
            skinTone: '#d49a6a',
            hairColor: '#1f2937',
            outfitColor: '#10b981',
            accentColor: '#fbbf24',
            style: 'casual',
          },
        },
      });
    } else {
      if (user.status !== 'ACTIVE') {
        throw new UnauthorizedException('Account is suspended or inactive');
      }
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { phoneVerifiedAt: user.phoneVerifiedAt ?? new Date(), lastLoginAt: new Date() },
      });
    }

    return this.issueTokens(user, meta);
  }

  async refresh(rawToken: string, meta?: { ipAddress?: string; deviceInfo?: string }): Promise<TokenBundle> {
    if (!rawToken) {
      throw new UnauthorizedException('Refresh token missing');
    }

    const tokenHash = this.hashToken(rawToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: if an already-revoked token is replayed, revoke all user sessions
    if (existing.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Session revoked for security reasons. Please sign in again.');
    }

    if (existing.expiresAt <= new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    if (existing.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is inactive');
    }

    await this.prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(existing.user, meta);
  }

  async logout(rawToken?: string): Promise<void> {
    if (!rawToken) return;
    const tokenHash = this.hashToken(rawToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async handleGoogleLogin(
    profile: { googleId: string; email: string; name: string },
    meta?: { ipAddress?: string; deviceInfo?: string },
  ): Promise<TokenBundle> {
    const email = profile.email.toLowerCase();
    let user = await this.prisma.user.findFirst({
      where: { OR: [{ googleId: profile.googleId }, { email }] },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          googleId: profile.googleId,
          email,
          name: profile.name,
          role: 'CUSTOMER',
          emailVerifiedAt: new Date(),
          lastLoginAt: new Date(),
        },
      });
    } else if (!user.googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { googleId: profile.googleId, emailVerifiedAt: user.emailVerifiedAt ?? new Date(), lastLoginAt: new Date() },
      });
    } else {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is suspended or inactive');
    }

    return this.issueTokens(user, meta);
  }

  async getMe(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');
    return this.toAuthUser(user);
  }
}
