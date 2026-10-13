import { Controller, Get, Param, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { MoviesService } from './movies.service';
import { GetMoviesDto } from './dto/get-movies.dto';
import { Public } from 'src/common/decorators/public';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';

@ApiTags('Movies')
@Public()
@UseInterceptors(CacheInterceptor)
@Controller('movies')
export class MoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  @Get('')
  @Cache(300, 'movies:list')
  @ApiOperation({ summary: 'Get movies with pagination and filters' })
  @ApiResponse({
    status: 200,
    description: 'Returns the list of movies with pagination metadata',
  })
  async getMoviesByFilter(@Query() query: GetMoviesDto) {
    const { movies, pagination } =
      await this.moviesService.getMoviesByFilter(query);
    return new SuccessResponse(movies, pagination);
  }

  @Get(':slug')
  @Cache(600, 'movies:detail')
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
  async getMovieBySlug(
    @Param('slug') slug: string,
    @Query() query: LangQueryDto,
  ) {
    const movie = await this.moviesService.getMovieBySlug(
      slug,
      resolveLocale(query.lang),
    );
    return new SuccessResponse(movie);
  }
}
