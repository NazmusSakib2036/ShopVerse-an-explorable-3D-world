import { Body, Controller, Get, Header, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  checkoutSchema,
  refundRequestSchema,
  type CheckoutInput,
  type JwtPayload,
  type RefundRequestInput,
} from '@shopverse/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post('checkout')
  checkout(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(checkoutSchema)) body: CheckoutInput,
  ) {
    return this.orders.checkout(user.sub, body);
  }

  @Get()
  listMine(@CurrentUser() user: JwtPayload) {
    return this.orders.listMine(user.sub);
  }

  @Get(':orderNumber')
  getOne(@CurrentUser() user: JwtPayload, @Param('orderNumber') orderNumber: string) {
    return this.orders.getByOrderNumber(user.sub, orderNumber, user.role);
  }

  @Get(':orderNumber/invoice')
  @Header('Content-Type', 'text/html; charset=utf-8')
  invoice(@CurrentUser() user: JwtPayload, @Param('orderNumber') orderNumber: string) {
    return this.orders.getInvoiceHtml(user.sub, orderNumber, user.role);
  }

  @Post(':orderNumber/cancel')
  cancel(@CurrentUser() user: JwtPayload, @Param('orderNumber') orderNumber: string) {
    return this.orders.cancel(user.sub, orderNumber);
  }

  @Post(':orderNumber/refunds')
  requestRefund(
    @CurrentUser() user: JwtPayload,
    @Param('orderNumber') orderNumber: string,
    @Body(new ZodValidationPipe(refundRequestSchema)) body: RefundRequestInput,
  ) {
    return this.orders.requestRefund(user.sub, orderNumber, body);
  }
}
