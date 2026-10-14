import { Module } from '@nestjs/common';
import { CacheInvalidationService } from './cache-invalidation.service';

/** Invalidation only. Reads bind per-controller via @UseInterceptors — writers of cached routes import this. */
@Module({
  providers: [CacheInvalidationService],
  exports: [CacheInvalidationService],
})
export class CacheModule {}
