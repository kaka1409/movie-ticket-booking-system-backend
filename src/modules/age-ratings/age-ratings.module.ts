import { Module } from '@nestjs/common';
import { AdminAgeRatingsController } from './controllers/admin-age-ratings.controller';
import { AgeRatingsController } from './controllers/age-ratings.controller';
import { AgeRatingsService } from './age-ratings.service';
import { AgeRatingsRepository } from './age-ratings.repository';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [AgeRatingsController, AdminAgeRatingsController],
  providers: [AgeRatingsService, AgeRatingsRepository],
  exports: [AgeRatingsService],
})
export class AgeRatingsModule {}
