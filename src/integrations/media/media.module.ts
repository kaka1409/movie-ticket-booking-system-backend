import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CloudinaryMediaStorage } from './cloudinary-media.storage';
import { MEDIA_STORAGE } from './constants';
import type { MediaStorage } from './interfaces/media-storage.interface';

/**
 * Avatar storage wiring. `MEDIA_STORAGE=disabled` (the default) provides `null`
 * so a fresh clone still boots; the upload route turns that into
 * 503 MEDIA_NOT_CONFIGURED instead of a crash at startup.
 */
@Module({
  providers: [
    {
      provide: MEDIA_STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService): MediaStorage | null =>
        config.get<string>('MEDIA_STORAGE') === 'cloudinary'
          ? new CloudinaryMediaStorage(config)
          : null,
    },
  ],
  exports: [MEDIA_STORAGE],
})
export class MediaModule {}
