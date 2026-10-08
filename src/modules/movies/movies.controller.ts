import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { MoviesService } from './movies.service';
import { GetMoviesDto } from './dto/get-movies.dto';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';

@ApiTags('Movies')
@Public()
@Controller('movies')
export class MoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  @Get('')
  @ApiOperation({ summary: 'Get movies with pagination and filters' })
  @ApiResponse({
    status: 200,
    description: 'Returns the list of movies with pagination metadata',
  })
  async getMovies(@Query() query: GetMoviesDto) {
    const { movies, pagination } = await this.moviesService.getMovies(query);
    return new SuccessResponse(movies, pagination);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get movie details by slug' })
  @ApiParam({
    name: 'slug',
    description: 'Unique slug identifier of the movie',
    example: 'interstellar',
  })
  @ApiResponse({ status: 200, description: 'Returns the movie details' })
  @ApiResponse({
    status: 404,
    description: 'Movie not found for the given slug',
  })
  async getMoviesBySlug(@Param('slug') slug: string) {
    const movie = await this.moviesService.getMoviesBySlug(slug);
    return new SuccessResponse(movie);
  }
}
