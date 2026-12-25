import { Injectable } from '@nestjs/common';
import type { NotificationChannel } from '@shopverse/database';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async send(params: {
    userId: string;
    type: string;
    title: string;
    body: string;
    channel?: NotificationChannel;
    data?: Record<string, unknown>;
  }) {
    return this.prisma.notification.create({
      data: {
        userId: params.userId,
        channel: params.channel ?? 'IN_APP',
        type: params.type,
        title: params.title,
        body: params.body,
        data: (params.data ?? undefined) as never,
        sentAt: new Date(),
      },
    });
  }

  listMine(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
  }

  async markRead(userId: string, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }
}
