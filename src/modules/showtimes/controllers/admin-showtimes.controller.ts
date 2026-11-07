import {
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { Roles } from 'src/common/decorators/roles.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { CreateShowtimeDto } from '../dto/create-showtime.dto';
import { UpdateShowtimeDto } from '../dto/update-showtime.dto';
import { ShowtimesService } from '../showtimes.service';

/** Admin showtime writes — the whole surface lives under `/admin/showtimes`. */
@ApiTags('Admin Showtimes')
@UseInterceptors(CacheInterceptor)
@Controller('admin/showtimes')
export class AdminShowtimesController {
  constructor(private readonly showtimesService: ShowtimesService) {}

  @Post()
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: create a showtime (endTime = duration + 15 min buffer)',
  })
  @ApiBody({ type: CreateShowtimeDto })
  @ApiResponse({ status: 201, description: 'Showtime created' })
  @ApiResponse({ status: 409, description: 'SHOWTIME_CONFLICT (room overlap)' })
  async createShowtime(@Body() dto: CreateShowtimeDto) {
    const showtime = await this.showtimesService.createShowtime(dto);
    return new SuccessResponse(showtime);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: move/reslot a showtime (blocked while bookings are live)',
  })
  @ApiResponse({ status: 200, description: 'Showtime updated' })
  @ApiResponse({
    status: 409,
    description: 'SHOWTIME_IN_USE / SHOWTIME_CONFLICT',
  })
  async updateShowtime(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateShowtimeDto,
  ) {
    const showtime = await this.showtimesService.updateShowtime(id, dto);
    return new SuccessResponse(showtime);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({
    summary:
      'Admin: delete a booking-free showtime (history is never destroyed)',
  })
  @ApiResponse({ status: 200, description: 'Showtime deleted' })
  @ApiResponse({ status: 409, description: 'SHOWTIME_IN_USE (bookings exist)' })
  async deleteShowtime(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.showtimesService.deleteShowtime(id);
    return new SuccessResponse(result);
  }
}
