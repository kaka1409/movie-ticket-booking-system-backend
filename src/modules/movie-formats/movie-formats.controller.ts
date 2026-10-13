import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { MovieFormatsService } from './movie-formats.service';

@ApiTags('Movie Formats')
@Public()
@Controller('formats')
export class MovieFormatsController {
  constructor(private readonly movieFormatsService: MovieFormatsService) {}

  @Get()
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
