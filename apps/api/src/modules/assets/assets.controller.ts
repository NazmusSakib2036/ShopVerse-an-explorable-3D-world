import { Body, Controller, Get, NotFoundException, Param, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { existsSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { z } from 'zod';
import type { AssetType } from '@shopverse/database';
import type { JwtPayload } from '@shopverse/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AssetsService } from './assets.service';

const uploadSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  mimeType: z.enum(['model/gltf-binary', 'image/png', 'image/jpeg', 'image/webp']),
  type: z.enum(['MODEL_GLB', 'IMAGE']),
  base64Data: z.string().min(10),
});

@ApiTags('Assets')
@Controller('assets')
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @ApiBearerAuth()
  @Roles('SELLER', 'ADMIN')
  @Get()
  list(@Query('type') type?: AssetType) {
    return this.assets.listAssets(type);
  }

  @ApiBearerAuth()
  @Roles('SELLER', 'ADMIN')
  @Post('upload')
  upload(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(uploadSchema))
    body: { filename: string; mimeType: string; type: 'MODEL_GLB' | 'IMAGE'; base64Data: string },
  ) {
    return this.assets.uploadValidatedBase64({ uploaderId: user.sub, ...body });
  }

  @Public()
  @Get('file/:objectKey')
  serveFile(@Param('objectKey') encodedKey: string, @Res() res: Response) {
    const key = decodeURIComponent(encodedKey);
    const uploadsRoot = normalize(join(process.cwd(), 'uploads'));
    const filePath = normalize(join(uploadsRoot, key));

    if (!filePath.startsWith(uploadsRoot) || !existsSync(filePath)) {
      throw new NotFoundException('Asset file not found');
    }
    return res.sendFile(filePath);
  }
}
