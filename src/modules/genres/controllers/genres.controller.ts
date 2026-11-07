import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBody } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { GenresService } from './genres.service';
import { CreateGenreDto } from './dto/create-genre.dto';
import { UpdateGenreDto } from './dto/update-genre.dto';

@ApiTags('Genres')
@UseInterceptors(CacheInterceptor)
@Controller('genres')
export class GenresController {
  constructor(private readonly genresService: GenresService) {}

  // ─── Admin management ─────────────────────────────────────────

  @Get('admin')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: all genres incl. inactive + movie usage' })
  @ApiResponse({ status: 200, description: 'Admin genre table' })
  async getAdminGenres() {
    const genres = await this.genresService.getAdminGenres();
    return new SuccessResponse(genres);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a genre' })
  @ApiBody({ type: CreateGenreDto })
  @ApiResponse({ status: 201, description: 'Genre created' })
  async createGenre(@Body() dto: CreateGenreDto) {
    const genre = await this.genresService.createGenre(dto);
    return new SuccessResponse(genre);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: edit a genre / toggle isActive' })
  @ApiResponse({ status: 200, description: 'Genre updated' })
  @ApiResponse({ status: 404, description: 'Genre not found' })
  async updateGenre(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateGenreDto,
  ) {
    const genre = await this.genresService.updateGenre(id, dto);
    return new SuccessResponse(genre);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: delete an unreferenced genre' })
  @ApiResponse({ status: 200, description: 'Genre deleted' })
  @ApiResponse({ status: 409, description: 'IN_USE (movies exist)' })
  async deleteGenre(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.genresService.deleteGenre(id);
    return new SuccessResponse(result);
  }

  // ─── Public read ──────────────────────────────────────────────

  @Get()
  @Public()
  @Cache(3600, 'genres:active')
  @ApiOperation({ summary: 'List active genres (movie filter options)' })
  @ApiResponse({
    status: 200,
    description: 'Returns active genres ordered by sortOrder then name',
  })
  async getActiveGenres(@Query() query: LangQueryDto) {
    const genres = await this.genresService.getActiveGenres(
      resolveLocale(query.lang),
    );
    return new SuccessResponse(genres);
  }
}
