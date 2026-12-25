import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { AddressInput, AvatarConfig, UpdateProfileInput } from '@shopverse/shared-types';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { OtpService } from '../auth/otp.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly otp: OtpService,
  ) {}

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const normalizedPhone = input.phone ? this.otp.normalizeBdPhone(input.phone) : input.phone;
    if (normalizedPhone) {
      const taken = await this.prisma.user.findFirst({
        where: { phone: normalizedPhone, id: { not: userId } },
        select: { id: true },
      });
      if (taken) throw new ConflictException('Phone number is already linked to another account');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.locale !== undefined ? { locale: input.locale } : {}),
        ...(input.phone !== undefined ? { phone: normalizedPhone } : {}),
      },
    });
    return this.auth.toAuthUser(updated);
  }

  async updateAvatar(userId: string, avatarConfig: AvatarConfig) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarConfig },
    });
    return this.auth.toAuthUser(updated);
  }

  listAddresses(userId: string) {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createAddress(userId: string, input: AddressInput) {
    return this.prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      }
      return tx.address.create({
        data: {
          ...input,
          phone: this.otp.normalizeBdPhone(input.phone),
          userId,
        },
      });
    });
  }

  async updateAddress(userId: string, addressId: string, input: Partial<AddressInput>) {
    const existing = await this.prisma.address.findFirst({ where: { id: addressId, userId } });
    if (!existing) throw new NotFoundException('Address not found');

    return this.prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      }
      return tx.address.update({
        where: { id: addressId },
        data: {
          ...input,
          ...(input.phone ? { phone: this.otp.normalizeBdPhone(input.phone) } : {}),
        },
      });
    });
  }

  async deleteAddress(userId: string, addressId: string) {
    const existing = await this.prisma.address.findFirst({ where: { id: addressId, userId } });
    if (!existing) throw new NotFoundException('Address not found');
    await this.prisma.address.delete({ where: { id: addressId } });
    return { deleted: true };
  }
}
