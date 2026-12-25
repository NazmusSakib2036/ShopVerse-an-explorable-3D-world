import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { JwtPayload } from '@shopverse/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { GamificationService } from './gamification.service';

@ApiTags('Gamification')
@Controller()
export class GamificationController {
  constructor(private readonly gamification: GamificationService) {}

  @Public()
  @Get('flash-sales/active')
  flashSales() {
    return this.gamification.getActiveFlashSales();
  }

  @ApiBearerAuth()
  @Get('quests')
  listQuests(@CurrentUser() user: JwtPayload) {
    return this.gamification.listQuests(user.sub);
  }

  @ApiBearerAuth()
  @Post('quests/:id/progress')
  progress(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(z.object({ amount: z.number().int().min(1).max(10).default(1) })))
    body: { amount: number },
  ) {
    return this.gamification.advanceQuest(user.sub, id, body.amount);
  }

  @ApiBearerAuth()
  @Post('quests/:id/claim')
  claim(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.gamification.claimReward(user.sub, id);
  }

  @ApiBearerAuth()
  @Post('visits')
  recordVisit(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(z.object({ districtSlug: z.string().optional(), shopSlug: z.string().optional() })))
    body: { districtSlug?: string; shopSlug?: string },
  ) {
    return this.gamification.recordVisit(user.sub, body);
  }

  @ApiBearerAuth()
  @Get('recommendations')
  recommendations(@CurrentUser() user: JwtPayload) {
    return this.gamification.getRecentVisitsAndRecommendations(user.sub);
  }
}
