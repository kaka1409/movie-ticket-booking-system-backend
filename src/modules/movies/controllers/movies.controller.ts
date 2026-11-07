import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';
import { MoviesService } from './movies.service';
import { GetMoviesDto } from './dto/get-movies.dto';
import { AdminGetMoviesDto } from './dto/admin-get-movies.dto';
import { GetRelatedMoviesDto } from './dto/get-related-movies.dto';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { UseGuards } from '@nestjs/common';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';

@ApiTags('Movies')
@UseInterceptors(CacheInterceptor)
@Controller('movies')
export class MoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  // ─── Admin management (declared before `:slug` so a literal path can never
  // be parsed as one, mirroring the payments register-order rule) ───────────

  @Get('list')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: all movies, every status, with usage counts',
  })
  @ApiResponse({ status: 200, description: 'Paginated admin movie table' })
  async getAdminMovies(@Query() query: AdminGetMoviesDto) {
    const { movies, counts, pagination } =
      await this.moviesService.getAdminMovies(query);
    return new SuccessResponse({ movies, counts }, pagination);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a movie (cast + genres included)' })
  @ApiResponse({ status: 201, description: 'Movie created' })
  @ApiBody({ type: CreateMovieDto })
  async createMovie(@Body() dto: CreateMovieDto) {
    const movie = await this.moviesService.createMovie(dto);
    return new SuccessResponse(movie);
  }

  @Patch(':slug')
  @Roles('ADMIN')
  @ApiOperation({
    summary:
      'Admin: update a movie (status moves forward only, slug immutable)',
  })
  @ApiParam({ name: 'slug', description: 'Movie slug' })
  @ApiResponse({ status: 200, description: 'Movie updated' })
  @ApiResponse({ status: 409, description: 'INVALID_STATE (status rollback)' })
  async updateMovie(@Param('slug') slug: string, @Body() dto: UpdateMovieDto) {
    const movie = await this.moviesService.updateMovieBySlug(slug, dto);
    return new SuccessResponse(movie);
  }

  @Delete(':slug')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: hard delete — refuses when the movie is referenced',
  })
  @ApiParam({ name: 'slug', description: 'Movie slug' })
  @ApiResponse({ status: 200, description: 'Movie deleted' })
  @ApiResponse({
    status: 409,
    description: 'MOVIE_IN_USE (showtimes/reviews/wishlist)',
  })
  async deleteMovie(@Param('slug') slug: string) {
    const result = await this.moviesService.deleteMovieBySlug(slug);
    return new SuccessResponse(result);
  }

  // ─── Public reads ─────────────────────────────────────────────

  @Get('')
  @Public()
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

  @Get(':slug/related')
  @Public()
  @Cache(300, 'movies:related')
  @ApiOperation({ summary: 'Get related movies for a given movie slug' })
  @ApiParam({ name: 'slug', description: 'Movie slug' })
  @ApiResponse({ status: 200, description: 'Returns related movies' })
  @ApiResponse({ status: 404, description: 'Movie not found' })
  async getRelatedMovies(
    @Param('slug') slug: string,
    @Query() query: GetRelatedMoviesDto,
  ) {
    const movies = await this.moviesService.getRelatedMovies(slug, query);
    return new SuccessResponse(movies);
  }

  @Get(':slug')
  @Public()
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
