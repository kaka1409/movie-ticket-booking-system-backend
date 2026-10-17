import { Module } from '@nestjs/common';
import { MovieFormatsController } from './movie-formats.controller';
import { MovieFormatsService } from './movie-formats.service';
import { MovieFormatsRepository } from './movie-formats.repository';

@Module({
  controllers: [MovieFormatsController],
  providers: [MovieFormatsService, MovieFormatsRepository],
  exports: [MovieFormatsService],
})
export class MovieFormatsModule {}
