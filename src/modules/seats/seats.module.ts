import { Module } from '@nestjs/common';
import { SeatsController } from './controllers/seats.controller';
import { SeatsService } from './services/seats.service';
import { SeatHoldsController } from './controllers/seat-holds.controller';
import { SeatTypesController } from './controllers/seat-types.controller';
import { SeatHoldsService } from './services/seat-holds.service';
import { SeatsRepository } from './seats.repository';
import { OptionalReadAuthGuard } from 'src/common/guards/optional-read-auth.guard';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';
import { CacheModule } from 'src/common/cache/cache.module';
import { KeyedMutex } from './keyed-mutex';
import { SweetboxPolicy } from './services/sweetbox-policy';

@Module({
  imports: [AdminReadAuthModule, CacheModule],
  controllers: [SeatsController, SeatHoldsController, SeatTypesController],
  providers: [
    SeatsService,
    SeatHoldsService,
    SeatsRepository,
    SweetboxPolicy,
    OptionalReadAuthGuard,
    KeyedMutex,
  ],
  exports: [SeatsService, SeatHoldsService, SweetboxPolicy],
})
export class SeatsModule {}
