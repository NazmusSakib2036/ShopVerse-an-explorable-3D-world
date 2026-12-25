import {
  BadRequestException,
  Injectable,
  Logger,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import type { AppEnv } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

const OTP_TTL_SECONDS = 300; // 5 minutes
const OTP_COOLDOWN_SECONDS = 60;
const OTP_MAX_PER_HOUR = 5;
const OTP_MAX_ATTEMPTS = 5;

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  normalizeBdPhone(raw: string): string {
    const digits = raw.replace(/\D/g, '');
    if (digits.startsWith('8801') && digits.length === 13) return digits.slice(2);
    return digits;
  }

  private hashCode(target: string, purpose: string, code: string): string {
    const pepper = this.config.get('OTP_PEPPER', { infer: true });
    return createHash('sha256').update(`${pepper}:${target}:${purpose}:${code}`).digest('hex');
  }

  async requestOtp(rawTarget: string, purpose: 'LOGIN' | 'VERIFY_PHONE') {
    const target = this.normalizeBdPhone(rawTarget);
    const cooldownKey = `otp:cooldown:${purpose}:${target}`;
    const hourlyKey = `otp:hourly:${purpose}:${target}`;

    const activeCooldown = await this.redis.get(cooldownKey);
    if (activeCooldown) {
      throw new HttpException(
        'Please wait 60 seconds before requesting another OTP',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const hourlyCount = await this.redis.incr(hourlyKey, 3600);
    if (hourlyCount > OTP_MAX_PER_HOUR) {
      throw new HttpException(
        'Too many OTP requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = String(randomInt(100000, 1000000));
    const codeHash = this.hashCode(target, purpose, code);
    const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);

    await this.prisma.otpVerification.create({
      data: { target, purpose, codeHash, expiresAt },
    });

    await this.redis.set(cooldownKey, '1', OTP_COOLDOWN_SECONDS);

    const isProd = this.config.get('NODE_ENV', { infer: true }) === 'production';
    this.logger.log(`OTP issued for ${target} (${purpose})`);

    return {
      sent: true,
      expiresInSeconds: OTP_TTL_SECONDS,
      ...(isProd ? {} : { devPreviewCode: code }),
    };
  }

  async verifyOtp(rawTarget: string, purpose: 'LOGIN' | 'VERIFY_PHONE', code: string): Promise<string> {
    const target = this.normalizeBdPhone(rawTarget);
    const record = await this.prisma.otpVerification.findFirst({
      where: {
        target,
        purpose,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BadRequestException('OTP is invalid or has expired');
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      throw new HttpException('Maximum OTP verification attempts exceeded', HttpStatus.TOO_MANY_REQUESTS);
    }

    const expectedBuf = Buffer.from(record.codeHash, 'hex');
    const actualBuf = Buffer.from(this.hashCode(target, purpose, code), 'hex');
    const matches = expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);

    if (!matches) {
      await this.prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('Incorrect OTP code');
    }

    await this.prisma.otpVerification.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });

    return target;
  }
}
