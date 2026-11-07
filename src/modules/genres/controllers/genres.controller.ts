import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { GenresService } from '../genres.service';

@ApiTags('Genres')
@UseInterceptors(CacheInterceptor)
@Controller('genres')
export class GenresController {
  constructor(private readonly genresService: GenresService) {}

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
