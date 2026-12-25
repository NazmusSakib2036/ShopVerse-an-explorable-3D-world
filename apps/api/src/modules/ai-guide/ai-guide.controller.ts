import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AiGuideService } from './ai-guide.service';

@ApiTags('AI Guide')
@Controller('ai-guide')
export class AiGuideController {
  constructor(private readonly guide: AiGuideService) {}

  @Public()
  @HttpCode(200)
  @Post('chat')
  chat(
    @Body(
      new ZodValidationPipe(
        z.object({
          message: z.string().trim().min(1).max(500),
          locale: z.enum(['en', 'bn']).default('en'),
        }),
      ),
    )
    body: { message: string; locale: 'en' | 'bn' },
  ) {
    return this.guide.chat(body.message, body.locale);
  }
}
