import { Module } from '@nestjs/common';
import { AdminCinemasController } from './controllers/admin-cinemas.controller';
import { CinemasController } from './controllers/cinemas.controller';
import { RoomsController } from './controllers/rooms.controller';
import { CinemasRepository } from './cinemas.repository';
import { CinemasService } from './cinemas.service';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [CinemasController, AdminCinemasController, RoomsController],
  providers: [CinemasService, CinemasRepository],
  exports: [CinemasService, CinemasRepository],
})
export class CinemasModule {}
