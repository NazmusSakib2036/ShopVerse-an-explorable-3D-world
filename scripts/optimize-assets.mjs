#!/usr/bin/env node
/**
 * ShopVerse 3D Asset Optimizer Pipeline
 * Optimizes raw GLB models with Meshopt compression, texture resizing, deduplication,
 * and optional KTX2/Basis encoding using @gltf-transform/cli.
 *
 * Usage:
 *   node scripts/optimize-assets.mjs ./raw-models ./apps/web/public/models
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

const [, , inputDir = './raw-models', outputDir = './apps/web/public/models'] = process.argv;

if (!existsSync(inputDir)) {
  console.error(`Input directory not found: ${inputDir}`);
  console.log('Usage: node scripts/optimize-assets.mjs <input-dir> <output-dir>');
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });

const files = readdirSync(inputDir).filter((f) => extname(f).toLowerCase() === '.glb');
if (files.length === 0) {
  console.log(`No .glb files found in ${inputDir}`);
  process.exit(0);
}

for (const file of files) {
  const src = join(inputDir, file);
  const dst = join(outputDir, file);
  const beforeKb = Math.round(statSync(src).size / 1024);

  console.log(`Optimizing ${file} (${beforeKb} KB)...`);
  execFileSync(
    'npx',
    [
      '--yes',
      '@gltf-transform/cli',
      'optimize',
      src,
      dst,
      '--compress',
      'meshopt',
      '--texture-compress',
      'webp',
      '--texture-size',
      '1024',
    ],
    { stdio: 'inherit' },
  );

  const afterKb = Math.round(statSync(dst).size / 1024);
  const savedPct = beforeKb > 0 ? Math.round(((beforeKb - afterKb) / beforeKb) * 100) : 0;
  console.log(`  -> Done: ${afterKb} KB (${savedPct}% smaller)`);
}
