import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { OptionalReadAuthGuard } from 'src/common/guards/optional-read-auth.guard';
import { Public } from 'src/common/decorators/public';
import { CurrentUser } from 'src/common/decorators/current-user';
import { SuccessResponse } from 'src/common/response/success.response';
import { GetSeatMapDto } from './dto/get-seat-map.dto';
import { SeatsService } from './seats.service';

@ApiTags('Seats')
// Public endpoint with optional identity — @Public skips the global Bearer
// guard; OptionalReadAuthGuard still resolves req.user from cookie/Bearer.
@Public()
@Controller('seats')
export class SeatsController {
  constructor(private readonly seatsService: SeatsService) {}

  @Get()
  @UseGuards(OptionalReadAuthGuard)
  @ApiOperation({
    summary:
      'Seat map for a showtime (optional identity: own holds stay selectable)',
  })
  @ApiQuery({ name: 'showtimeId', required: true, format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Returns rows → segments → seat cells',
  })
  @ApiResponse({ status: 404, description: 'Showtime not found' })
  async getSeatMap(
    @Query() query: GetSeatMapDto,
    @CurrentUser() user?: { id: string },
  ) {
    const map = await this.seatsService.getSeatMap(query.showtimeId, user?.id);
    return new SuccessResponse(map);
  }
}
