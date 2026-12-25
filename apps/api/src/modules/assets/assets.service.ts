import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import type { AssetType } from '@shopverse/database';
import { PrismaService } from '../../prisma/prisma.service';

export function verifyMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  switch (mimeType) {
    case 'model/gltf-binary':
      // "glTF" ASCII magic bytes (0x67, 0x6C, 0x54, 0x46)
      return buffer[0] === 0x67 && buffer[1] === 0x6c && buffer[2] === 0x54 && buffer[3] === 0x46;
    case 'image/png':
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/webp':
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    default:
      return false;
  }
}

const ALLOWED_EXT: Record<string, string> = {
  'model/gltf-binary': '.glb',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

@Injectable()
export class AssetsService {
  private readonly uploadDir = join(process.cwd(), 'uploads');

  constructor(private readonly prisma: PrismaService) {}

  async listAssets(type?: AssetType) {
    return this.prisma.asset.findMany({
      where: type ? { type } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 60,
    });
  }

  async uploadValidatedBase64(params: {
    uploaderId: string;
    filename: string;
    mimeType: string;
    type: AssetType;
    base64Data: string;
  }) {
    const ext = ALLOWED_EXT[params.mimeType];
    if (!ext) {
      throw new BadRequestException(`Unsupported MIME type: ${params.mimeType}`);
    }
    const rawExt = extname(params.filename).toLowerCase();
    if (rawExt && !['.glb', '.png', '.jpg', '.jpeg', '.webp'].includes(rawExt)) {
      throw new BadRequestException('Invalid file extension');
    }

    const stripped = params.base64Data.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(stripped, 'base64');
    if (buffer.length === 0 || buffer.length > 25 * 1024 * 1024) {
      throw new BadRequestException('File must be between 1 byte and 25 MB');
    }

    if (!verifyMagicBytes(buffer, params.mimeType)) {
      throw new BadRequestException('File content does not match declared file format (magic-byte check failed)');
    }

    const sha256 = createHash('sha256').update(buffer).digest('hex');
    const objectKey = `${params.type.toLowerCase()}/${randomUUID()}${ext}`;
    const targetPath = join(this.uploadDir, objectKey);

    await mkdir(join(this.uploadDir, params.type.toLowerCase()), { recursive: true });
    await writeFile(targetPath, buffer);

    const apiPublic = process.env.API_PUBLIC_URL || 'http://localhost:4000';
    return this.prisma.asset.create({
      data: {
        uploaderId: params.uploaderId,
        type: params.type,
        bucket: process.env.S3_BUCKET || 'local-uploads',
        objectKey,
        cdnUrl: `${apiPublic}/api/v1/assets/file/${encodeURIComponent(objectKey)}`,
        mimeType: params.mimeType,
        sizeBytes: buffer.length,
        sha256,
        compression: params.type === 'MODEL_GLB' ? 'none' : undefined,
        metadata: { originalFilename: params.filename },
      },
    });
  }
}
