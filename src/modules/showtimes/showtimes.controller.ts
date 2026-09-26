import { Controller, Get, Query } from '@nestjs/common';
import { SuccessResponse } from 'src/common/response/success.response';
import { GetShowtimesDto } from './dto/get-showtimes.dto';
import { ShowtimesService } from './showtimes.service';

@Controller('showtimes')
export class ShowtimesController {
  constructor(private readonly showtimesService: ShowtimesService) {}

  @Get()
  async getShowtimes(@Query() query: GetShowtimesDto) {
    const showtimes = await this.showtimesService.getShowtimes(query);
    return new SuccessResponse(showtimes);
  }
}
