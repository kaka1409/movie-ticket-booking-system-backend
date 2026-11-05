import sharp from 'sharp';
import { AVATAR_SIZE, normalizeAvatar } from './normalize-avatar.util';

function createImage(width: number, height: number) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 51, g: 102, b: 153 },
    },
  })
    .jpeg()
    .toBuffer();
}

describe('normalizeAvatar', () => {
  it('crops a wide image to a square WebP', async () => {
    const result = await normalizeAvatar(await createImage(1200, 600));

    expect(result).not.toBeNull();
    expect(result?.contentType).toBe('image/webp');

    const metadata = await sharp(result!.buffer).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(AVATAR_SIZE);
    expect(metadata.height).toBe(AVATAR_SIZE);
  });

  it('upscales a small image to the square size', async () => {
    const result = await normalizeAvatar(await createImage(64, 64));

    const metadata = await sharp(result!.buffer).metadata();
    expect(metadata.width).toBe(AVATAR_SIZE);
    expect(metadata.height).toBe(AVATAR_SIZE);
  });

  it('rejects bytes that are not an image', async () => {
    expect(
      await normalizeAvatar(Buffer.from('definitely not an image')),
    ).toBeNull();
  });

  it('rejects an empty buffer', async () => {
    expect(await normalizeAvatar(Buffer.alloc(0))).toBeNull();
  });
});
