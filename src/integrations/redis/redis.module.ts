import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';

/** Global Redis connection + 503 guard. KeyedMutex not here (generic, seats-only, unexported via SeatsModule). */
@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
