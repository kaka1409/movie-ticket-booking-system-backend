import sharp from 'sharp';

/** Square edge of a stored avatar — every skin renders it in a circle. */
export const AVATAR_SIZE = 512;
/** Transport ceiling for one upload, enforced by multer before sharp sees it. */
export const AVATAR_MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
/** Decompression-bomb guard: a 2 MiB file can still decode to gigapixels. */
const MAX_INPUT_PIXELS = 40_000_000;
const OUTPUT_QUALITY = 82;

/** Inputs sharp can safely decode. SVG is deliberately absent (it can script). */
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif', 'gif', 'tiff']);

export interface NormalizedImage {
  buffer: Buffer;
  contentType: 'image/webp';
}

/**
 * Decode → orient → square-crop → WebP. The client already downscales, so this
 * is the server's own guarantee: whatever arrives, storage only ever holds one
 * 512² WebP per avatar, and EXIF orientation is baked in rather than trusted.
 *
 * Returns `null` when the bytes are not a decodable, allowlisted image — the
 * caller turns that into `400 UNSUPPORTED_IMAGE` (a corrupt file and a PDF are
 * the same answer to the API consumer).
 */
export async function normalizeAvatar(
  input: Buffer,
): Promise<NormalizedImage | null> {
  try {
    const pipeline = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS });
    const metadata = await pipeline.metadata();
    if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) return null;

    const buffer = await pipeline
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, {
        fit: 'cover',
        position: 'attention',
      })
      .webp({ quality: OUTPUT_QUALITY })
      .toBuffer();

    return { buffer, contentType: 'image/webp' };
  } catch {
    return null;
  }
}
