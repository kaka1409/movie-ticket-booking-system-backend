import { Module } from '@nestjs/common';
import { CacheInvalidationService } from './cache-invalidation.service';

/**
 * Cache invalidation only. The read side (`CacheInterceptor`) is bound per
 * controller via `@UseInterceptors`, so there is nothing to import here to get
 * it — modules that *write* data read by a cached route import this.
 */
@Module({
  providers: [CacheInvalidationService],
  exports: [CacheInvalidationService],
})
export class CacheModule {}
