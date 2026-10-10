import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';

/**
 * `RedisModule` is global: `RedisService` (connection + 503 guard) is available
 * to every module without an import.
 *
 * `KeyedMutex` deliberately does **not** live here — it is generic async
 * serialisation, not Redis machinery, and its only consumer is the seat-hold
 * flow. It is registered in `SeatsModule` and not exported, so no other module
 * can inject it.
 */
@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
