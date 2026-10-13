import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { AgeRatingsService } from './age-ratings.service';

@ApiTags('Age Ratings')
@Public()
@Controller('age-ratings')
export class AgeRatingsController {
  constructor(private readonly ageRatingsService: AgeRatingsService) {}

  @Get()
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
