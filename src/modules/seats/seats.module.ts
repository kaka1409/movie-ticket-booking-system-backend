import { Module } from '@nestjs/common';
import { SeatsController } from './seats.controller';
import { SeatsService } from './seats.service';
import { OptionalReadAuthGuard } from 'src/common/guards/optional-read-auth.guard';

@Module({
  controllers: [SeatsController],
  providers: [SeatsService, OptionalReadAuthGuard],
  exports: [SeatsService],
})
export class SeatsModule {}
