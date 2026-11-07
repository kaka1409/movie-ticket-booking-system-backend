import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { MovieFormatsService } from '../movie-formats.service';

@ApiTags('Movie Formats')
@UseInterceptors(CacheInterceptor)
@Controller('formats')
export class MovieFormatsController {
  constructor(private readonly movieFormatsService: MovieFormatsService) {}

  // ─── Public read ──────────────────────────────────────────────

  @Get()
  @Public()
  @Cache(3600, 'formats:active')
  @ApiOperation({
    summary: 'List active showtime formats (movie filter options)',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns active formats ordered by sortOrder then name',
  })
  async getActiveFormats(@Query() query: LangQueryDto) {
    const formats = await this.movieFormatsService.getActiveFormats(
      resolveLocale(query.lang),
    );
    return new SuccessResponse(formats);
  }
}
