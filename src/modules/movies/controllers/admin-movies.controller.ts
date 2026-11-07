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
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';
import { MoviesService } from '../movies.service';
import { AdminGetMoviesDto } from '../dto/admin-get-movies.dto';
import { CreateMovieDto } from '../dto/create-movie.dto';
import { UpdateMovieDto } from '../dto/update-movie.dto';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';

/** Admin movie management — the whole surface lives under `/admin/movies`. */
@ApiTags('Admin Movies')
@UseInterceptors(CacheInterceptor)
@Controller('admin/movies')
export class AdminMoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  @Get()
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
}
