import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Public()
  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    const [districts, shops, products] = await Promise.all([
      this.prisma.district.count(),
      this.prisma.shop.count(),
      this.prisma.product.count(),
    ]);

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: 'connected',
      cacheMode: this.redis.mode,
      counts: { districts, shops, products },
    };
  }
}
