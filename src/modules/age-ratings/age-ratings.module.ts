import { Module } from '@nestjs/common';
import { AgeRatingsController } from './age-ratings.controller';
import { AgeRatingsService } from './age-ratings.service';
import { AgeRatingsRepository } from './age-ratings.repository';

@Module({
  controllers: [AgeRatingsController],
  providers: [AgeRatingsService, AgeRatingsRepository],
  exports: [AgeRatingsService],
})
export class AgeRatingsModule {}
