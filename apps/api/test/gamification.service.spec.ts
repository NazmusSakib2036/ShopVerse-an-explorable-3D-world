import { BadRequestException } from '@nestjs/common';
import { GamificationService } from '../src/modules/gamification/gamification.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { NotificationsService } from '../src/modules/notifications/notifications.service';

describe('GamificationService', () => {
  it('blocks double-claiming an already claimed quest reward', async () => {
    const tx = {
      userQuest: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'uq-1',
          completedAt: new Date(),
          claimedAt: new Date(),
        }),
      },
    };
    const prisma = {
      quest: { findUnique: jest.fn().mockResolvedValue({ id: 'q-1', type: 'DAILY', code: 'daily-1', reward: { coinAmount: 100 } }) },
      $transaction: jest.fn(async (cb) => cb(tx)),
    };
    const svc = new GamificationService(prisma as unknown as PrismaService, { send: jest.fn() } as unknown as NotificationsService);
    await expect(svc.claimReward('u-1', 'q-1')).rejects.toBeInstanceOf(BadRequestException);
  });
});
