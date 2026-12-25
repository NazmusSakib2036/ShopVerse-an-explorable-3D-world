import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { wishlistToggleSchema, type JwtPayload } from '@shopverse/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { WishlistService } from './wishlist.service';

@ApiTags('Wishlist')
@ApiBearerAuth()
@Controller('wishlists')
export class WishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  @Get()
  getMine(@CurrentUser() user: JwtPayload) {
    return this.wishlist.getDefault(user.sub);
  }

  @Post('toggle')
  toggle(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(wishlistToggleSchema)) body: { productId: string; variantId?: string },
  ) {
    return this.wishlist.toggle(user.sub, body.productId, body.variantId);
  }
}
