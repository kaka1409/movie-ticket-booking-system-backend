import { Module } from '@nestjs/common';
import { ShowtimesController } from './showtimes.controller';
import { ShowtimesRepository } from './showtimes.repository';
import { ShowtimesService } from './showtimes.service';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [ShowtimesController],
  providers: [ShowtimesService, ShowtimesRepository],
})
export class ShowtimesModule {}
