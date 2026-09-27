import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SuccessResponse } from 'src/common/response/success.response';
import { GetShowtimesDto } from './dto/get-showtimes.dto';
import { ShowtimesService } from './showtimes.service';

@ApiTags('Showtimes')
@Controller('showtimes')
export class ShowtimesController {
  constructor(private readonly showtimesService: ShowtimesService) {}

  @Get()
  @ApiOperation({ summary: 'Get showtimes by movie slug and date' })
  @ApiResponse({
    status: 200,
    description: 'Returns available showtimes grouped by cinema and room',
  })
  @ApiResponse({ status: 404, description: 'Movie not found' })
  async getShowtimes(@Query() query: GetShowtimesDto) {
    const showtimes = await this.showtimesService.getShowtimes(query);
    return new SuccessResponse(showtimes);
  }
}
