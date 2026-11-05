import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import type {
  MediaObject,
  MediaStorage,
  MediaUpload,
} from './interfaces/media-storage.interface';

/**
 * Cloudinary adapter. The API secret stays on the server — the browser never
 * sees a credential or a signed upload, it only receives the result URL.
 *
 * `format`/`overwrite`/`invalidate` matter for avatars: the object is already a
 * normalized 512² WebP, and invalidating the CDN on replace keeps a stale copy
 * from surviving the (content-addressed) key change.
 */
@Injectable()
export class CloudinaryMediaStorage implements MediaStorage {
  private readonly logger = new Logger(CloudinaryMediaStorage.name);

  constructor(config: ConfigService) {
    cloudinary.config({
      cloud_name: config.get<string>('CLOUDINARY_CLOUD_NAME'),
      api_key: config.get<string>('CLOUDINARY_API_KEY'),
      api_secret: config.get<string>('CLOUDINARY_API_SECRET'),
      secure: true,
    });
  }

  put(upload: MediaUpload): Promise<MediaObject> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: upload.publicId,
          resource_type: 'image',
          format: 'webp',
          overwrite: true,
          invalidate: true,
        },
        (error, result) => {
          if (error || !result) {
            reject(
              new Error(
                error?.message ?? 'Cloudinary returned no upload result',
              ),
            );
            return;
          }
          resolve({ url: result.secure_url });
        },
      );

      stream.end(upload.buffer);
    });
  }

  async delete(publicId: string): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId, { invalidate: true });
    } catch (error) {
      // Cleanup is best effort: an orphaned object costs storage, it must not
      // turn a successful profile update into a 500.
      this.logger.warn(
        `Cloudinary delete failed for ${publicId}: ${String(error)}`,
      );
    }
  }
}
