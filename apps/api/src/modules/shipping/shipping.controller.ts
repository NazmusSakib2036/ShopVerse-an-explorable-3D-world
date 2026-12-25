import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { shippingQuoteSchema, type ShippingQuoteInput } from '@shopverse/shared-types';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ShippingService } from './shipping.service';

@ApiTags('Shipping')
@Controller('shipping')
export class ShippingController {
  constructor(private readonly shipping: ShippingService) {}

  @Public()
  @Get('zones')
  zones() {
    return this.shipping.listZones();
  }

  @Public()
  @HttpCode(200)
  @Post('quote')
  quote(@Body(new ZodValidationPipe(shippingQuoteSchema)) body: ShippingQuoteInput) {
    return this.shipping.quote(body.division, body.subtotal, body.weightGrams);
  }
}
