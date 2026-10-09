import { Module } from '@nestjs/common';
import { MovieFormatsController } from './movie-formats.controller';
import { MovieFormatsService } from './movie-formats.service';

@Module({
  controllers: [MovieFormatsController],
  providers: [MovieFormatsService],
  exports: [MovieFormatsService],
})
export class MovieFormatsModule {}
