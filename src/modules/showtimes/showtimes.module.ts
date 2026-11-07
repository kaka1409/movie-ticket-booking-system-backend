import { Module } from '@nestjs/common';
import { AdminShowtimesController } from './controllers/admin-showtimes.controller';
import { ShowtimesController } from './controllers/showtimes.controller';
import { ShowtimesRepository } from './showtimes.repository';
import { ShowtimesService } from './showtimes.service';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [ShowtimesController, AdminShowtimesController],
  providers: [ShowtimesService, ShowtimesRepository],
})
export class ShowtimesModule {}
