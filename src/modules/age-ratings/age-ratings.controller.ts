import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';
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
  async getAllAgeRatings() {
    const ageRatings = await this.ageRatingsService.getAllAgeRatings();
    return new SuccessResponse(ageRatings);
  }
}
