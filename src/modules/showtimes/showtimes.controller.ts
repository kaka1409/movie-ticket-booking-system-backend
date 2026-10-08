import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';
import { GetShowtimesDto } from './dto/get-showtimes.dto';
import { GetShowtimeDatesDto } from './dto/get-showtime-dates.dto';
import { ShowtimesService } from './showtimes.service';

@ApiTags('Showtimes')
@Public()
@Controller('showtimes')
export class ShowtimesController {
  constructor(private readonly showtimesService: ShowtimesService) {}

  @Get()
  @ApiOperation({
    summary: 'Get showtimes by movie slug and date (grouped by cinema)',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns available showtimes grouped by cinema',
  })
  @ApiResponse({ status: 404, description: 'Movie not found' })
  async getShowtimes(@Query() query: GetShowtimesDto) {
    const data = await this.showtimesService.getShowtimes(query);
    return new SuccessResponse(data);
  }

  @Get('dates')
  @ApiOperation({ summary: 'Get available showtime dates for a movie' })
  @ApiResponse({
    status: 200,
    description: 'Returns list of upcoming dates that have showtimes',
  })
  @ApiResponse({ status: 404, description: 'Movie not found' })
  async getShowtimeDates(@Query() query: GetShowtimeDatesDto) {
    const dates = await this.showtimesService.getShowtimeDates(query);
    return new SuccessResponse(dates);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single showtime detail by ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns detailed information of a showtime',
  })
  @ApiResponse({ status: 404, description: 'Showtime not found' })
  async getShowtimeById(@Param('id', ParseUUIDPipe) id: string) {
    const showtime = await this.showtimesService.getShowtimeById(id);
    return new SuccessResponse(showtime);
  }
}
