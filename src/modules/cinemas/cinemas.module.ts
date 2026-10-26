import { Module } from '@nestjs/common';
import { CinemasController } from './controllers/cinemas.controller';
import { RoomsController } from './controllers/rooms.controller';
import { CinemasRepository } from './cinemas.repository';
import { CinemasService } from './cinemas.service';
import { CacheModule } from 'src/common/cache/cache.module';

@Module({
  imports: [CacheModule],
  controllers: [CinemasController, RoomsController],
  providers: [CinemasService, CinemasRepository],
  exports: [CinemasService, CinemasRepository],
})
export class CinemasModule {}
