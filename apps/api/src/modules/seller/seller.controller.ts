import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  createProductSchema,
  createShopSchema,
  sellerRegisterSchema,
  updateInventorySchema,
  type CreateProductInput,
  type CreateShopInput,
  type JwtPayload,
  type SellerRegisterInput,
} from '@shopverse/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { SellerService } from './seller.service';

@ApiTags('Seller')
@Controller('seller')
export class SellerController {
  constructor(private readonly seller: SellerService) {}

  @Public()
  @Get('templates')
  templates() {
    return this.seller.listTemplates();
  }

  @ApiBearerAuth()
  @Post('register')
  register(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(sellerRegisterSchema)) body: SellerRegisterInput,
  ) {
    return this.seller.registerSeller(user.sub, body);
  }

  @ApiBearerAuth()
  @Roles('SELLER', 'ADMIN')
  @Get('dashboard')
  dashboard(@CurrentUser() user: JwtPayload) {
    return this.seller.getMySellerDashboard(user.sub);
  }

  @ApiBearerAuth()
  @Roles('SELLER', 'ADMIN')
  @Post('shops')
  createShop(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(createShopSchema)) body: CreateShopInput,
  ) {
    return this.seller.createShop(user.sub, body);
  }

  @ApiBearerAuth()
  @Roles('SELLER', 'ADMIN')
  @Post('products')
  createProduct(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(createProductSchema)) body: CreateProductInput,
  ) {
    return this.seller.createProduct(user.sub, body);
  }

  @ApiBearerAuth()
  @Roles('SELLER', 'ADMIN')
  @Patch('inventory/:variantId')
  updateInventory(
    @CurrentUser() user: JwtPayload,
    @Param('variantId') variantId: string,
    @Body(new ZodValidationPipe(updateInventorySchema))
    body: { quantityOnHand: number; lowStockThreshold?: number },
  ) {
    return this.seller.updateInventory(user.sub, variantId, body.quantityOnHand, body.lowStockThreshold);
  }

  @ApiBearerAuth()
  @Roles('SELLER', 'ADMIN')
  @Patch('order-items/:id/status')
  updateFulfill(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(z.object({ fulfillState: z.enum(['PENDING', 'PACKED', 'SHIPPED', 'DELIVERED']) })))
    body: { fulfillState: string },
  ) {
    return this.seller.updateOrderItemFulfillment(user.sub, id, body.fulfillState);
  }
}
