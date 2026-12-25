import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { JwtPayload } from '@shopverse/shared-types';
import { CouponsService } from './coupons.service';

const validateBodySchema = z.object({
  code: z.string().trim().min(2).max(48),
  subtotal: z.number().min(0),
});

@ApiTags('Coupons')
@ApiBearerAuth()
@Controller('coupons')
export class CouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @HttpCode(200)
  @Post('validate')
  validate(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(validateBodySchema)) body: { code: string; subtotal: number },
  ) {
    return this.coupons.evaluate(body.code, body.subtotal, user.sub);
  }
}
