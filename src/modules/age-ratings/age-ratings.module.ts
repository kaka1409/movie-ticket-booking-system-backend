import { Module } from '@nestjs/common';
import { AgeRatingsController } from './age-ratings.controller';
import { AgeRatingsService } from './age-ratings.service';
import { AgeRatingsRepository } from './age-ratings.repository';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [AgeRatingsController],
  providers: [AgeRatingsService, AgeRatingsRepository],
  exports: [AgeRatingsService],
})
export class AgeRatingsModule {}
