import { Module } from '@nestjs/common';
import { AdminMoviesController } from './controllers/admin-movies.controller';
import { MoviesController } from './controllers/movies.controller';
import { MoviesService } from './movies.service';
import { MoviesRepository } from './movies.repository';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';
import { CastModule } from 'src/modules/cast/cast.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule, CastModule],
  controllers: [MoviesController, AdminMoviesController],
  providers: [MoviesService, MoviesRepository],
  exports: [MoviesService, MoviesRepository],
})
export class MoviesModule {}
