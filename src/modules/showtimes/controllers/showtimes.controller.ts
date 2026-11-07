import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { GetShowtimesDto } from '../dto/get-showtimes.dto';
import { GetShowtimeDatesDto } from '../dto/get-showtime-dates.dto';
import { ShowtimesService } from '../showtimes.service';

@ApiTags('Showtimes')
@UseInterceptors(CacheInterceptor)
@Controller('showtimes')
export class ShowtimesController {
  constructor(private readonly showtimesService: ShowtimesService) {}

  // ─── Public reads ─────────────────────────────────────────────

  @Get()
  @Public()
  @Cache(120, 'showtimes:list')
  @ApiOperation({
    summary: 'Get showtimes by movie slug and date (grouped by cinema)',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns available showtimes grouped by cinema',
  })
  @ApiResponse({ status: 404, description: 'Movie not found' })
  async getShowtimesGroupedByCinema(@Query() query: GetShowtimesDto) {
    const data = await this.showtimesService.getShowtimesGroupedByCinema(query);
    return new SuccessResponse(data);
  }

  @Get('dates')
  @Public()
  @Cache(300, 'showtimes:dates')
  @ApiOperation({
    summary: 'Get available showtime dates for a movie',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns list of upcoming dates that have showtimes',
  })
  @ApiResponse({ status: 404, description: 'Movie not found' })
  async getAvailableDatesByMovieSlug(@Query() query: GetShowtimeDatesDto) {
    const dates =
      await this.showtimesService.getAvailableDatesByMovieSlug(query);
    return new SuccessResponse(dates);
  }

  @Get(':id')
  @Public()
  @Cache(120, 'showtimes:detail')
  @ApiOperation({
    summary: 'Get single showtime detail by ID',
  })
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
