import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  addToCartSchema,
  applyCouponSchema,
  mergeCartSchema,
  updateCartItemSchema,
  type AddToCartInput,
  type ApplyCouponInput,
  type JwtPayload,
  type MergeCartInput,
  type UpdateCartItemInput,
} from '@shopverse/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CartService } from './cart.service';

@ApiTags('Cart')
@ApiBearerAuth()
@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  getCart(@CurrentUser() user: JwtPayload) {
    return this.cart.getCart(user.sub);
  }

  @Post('items')
  addItem(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(addToCartSchema)) body: AddToCartInput,
  ) {
    return this.cart.addItem(user.sub, body);
  }

  @Patch('items/:id')
  updateItem(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateCartItemSchema)) body: UpdateCartItemInput,
  ) {
    return this.cart.updateItem(user.sub, id, body.quantity);
  }

  @Delete('items/:id')
  removeItem(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.cart.removeItem(user.sub, id);
  }

  @Post('merge')
  merge(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(mergeCartSchema)) body: MergeCartInput,
  ) {
    return this.cart.mergeGuestItems(user.sub, body.items);
  }

  @Post('coupon')
  applyCoupon(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(applyCouponSchema)) body: ApplyCouponInput,
  ) {
    return this.cart.applyCoupon(user.sub, body.code);
  }

  @Delete('coupon')
  removeCoupon(@CurrentUser() user: JwtPayload) {
    return this.cart.removeCoupon(user.sub);
  }
}
