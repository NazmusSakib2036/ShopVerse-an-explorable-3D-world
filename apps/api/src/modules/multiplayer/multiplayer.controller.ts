import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { JwtPayload } from '@shopverse/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { MultiplayerService } from './multiplayer.service';

@ApiTags('Multiplayer')
@Controller('rooms')
export class MultiplayerController {
  constructor(private readonly multiplayer: MultiplayerService) {}

  @ApiBearerAuth()
  @Post()
  create(@CurrentUser() user: JwtPayload) {
    return this.multiplayer.createRoom(user.sub);
  }

  @Public()
  @Get(':code')
  getOne(@Param('code') code: string) {
    return this.multiplayer.getRoom(code);
  }

  @ApiBearerAuth()
  @Post(':code/join')
  join(@CurrentUser() user: JwtPayload, @Param('code') code: string) {
    return this.multiplayer.joinRoom(user.sub, code);
  }

  @ApiBearerAuth()
  @Post(':code/wishlist')
  toggleWishlist(
    @CurrentUser() user: JwtPayload,
    @Param('code') code: string,
    @Body(new ZodValidationPipe(z.object({ productId: z.string().min(1) })))
    body: { productId: string },
  ) {
    return this.multiplayer.toggleSharedWishlistItem(user.sub, code, body.productId);
  }
}
