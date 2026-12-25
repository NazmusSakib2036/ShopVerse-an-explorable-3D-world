import { Body, Controller, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { PaymentProvider } from '@shopverse/shared-types';
import { Public } from '../../common/decorators/public.decorator';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@Controller('webhooks/payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Public()
  @HttpCode(200)
  @Post(':provider')
  handleWebhook(
    @Param('provider') providerParam: string,
    @Body() payload: Record<string, unknown>,
    @Headers('x-webhook-signature') signature?: string,
  ) {
    const provider = providerParam.toUpperCase() as PaymentProvider;
    return this.payments.processWebhook(provider, payload, signature);
  }
}
