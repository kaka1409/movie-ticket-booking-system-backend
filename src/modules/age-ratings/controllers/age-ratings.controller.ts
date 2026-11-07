import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { AgeRatingsService } from '../age-ratings.service';

@ApiTags('Age Ratings')
@UseInterceptors(CacheInterceptor)
@Controller('age-ratings')
export class AgeRatingsController {
  constructor(private readonly ageRatingsService: AgeRatingsService) {}

  // ─── Public read ──────────────────────────────────────────────

  @Get()
  @Public()
  @Cache(3600, 'age-ratings:active')
  @ApiOperation({ summary: 'List active age ratings (movie filter options)' })
  @ApiResponse({
    status: 200,
    description: 'Returns active age ratings ordered by sortOrder then name',
  })
  async getActiveAgeRatings(@Query() query: LangQueryDto) {
    const ageRatings = await this.ageRatingsService.getActiveAgeRatings(
      resolveLocale(query.lang),
    );
    return new SuccessResponse(ageRatings);
  }
}
