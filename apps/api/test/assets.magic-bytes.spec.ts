import { verifyMagicBytes } from '../src/modules/assets/assets.service';

describe('Assets magic-byte verification', () => {
  it('accepts valid GLB header bytes', () => {
    const glb = Buffer.alloc(16);
    glb.write('glTF', 0, 'ascii');
    expect(verifyMagicBytes(glb, 'model/gltf-binary')).toBe(true);
  });

  it('rejects disguised executable/text file claiming to be GLB', () => {
    const fake = Buffer.from('#!/bin/bash\nrm -rf /');
    expect(verifyMagicBytes(fake, 'model/gltf-binary')).toBe(false);
  });

  it('validates PNG and JPEG signatures accurately', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(verifyMagicBytes(png, 'image/png')).toBe(true);
    expect(verifyMagicBytes(png, 'image/jpeg')).toBe(false);
    expect(verifyMagicBytes(jpg, 'image/jpeg')).toBe(true);
  });
});
