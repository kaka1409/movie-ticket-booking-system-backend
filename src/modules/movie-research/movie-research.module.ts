import { Module } from '@nestjs/common';
import { MoviesModule } from '../movies/movies.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';
import { MovieResearchController } from './movie-research.controller';
import { MovieResearchRepository } from './movie-research.repository';
import { MovieResearchService } from './movie-research.service';

@Module({
  imports: [MoviesModule, AdminReadAuthModule],
  controllers: [MovieResearchController],
  providers: [MovieResearchService, MovieResearchRepository],
})
export class MovieResearchModule {}
