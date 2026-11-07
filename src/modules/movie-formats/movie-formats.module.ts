import { Module } from '@nestjs/common';
import { AdminMovieFormatsController } from './controllers/admin-movie-formats.controller';
import { MovieFormatsController } from './controllers/movie-formats.controller';
import { MovieFormatsService } from './movie-formats.service';
import { MovieFormatsRepository } from './movie-formats.repository';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [MovieFormatsController, AdminMovieFormatsController],
  providers: [MovieFormatsService, MovieFormatsRepository],
  exports: [MovieFormatsService],
})
export class MovieFormatsModule {}
