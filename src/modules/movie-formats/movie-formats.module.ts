import { Module } from '@nestjs/common';
import { MovieFormatsController } from './movie-formats.controller';
import { MovieFormatsService } from './movie-formats.service';
import { MovieFormatsRepository } from './movie-formats.repository';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [MovieFormatsController],
  providers: [MovieFormatsService, MovieFormatsRepository],
  exports: [MovieFormatsService],
})
export class MovieFormatsModule {}
