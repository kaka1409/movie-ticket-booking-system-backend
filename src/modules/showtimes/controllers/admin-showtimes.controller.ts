import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { Roles } from 'src/common/decorators/roles.decorator';
import { Public } from 'src/common/decorators/public';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { CreateShowtimeDto } from '../dto/create-showtime.dto';
import { UpdateShowtimeDto } from '../dto/update-showtime.dto';
import { SeedShowtimesDto } from '../dto/seed-showtimes.dto';
import { ScheduleDateDto } from '../dto/schedule-date.dto';
import { ScheduleSummaryDto } from '../dto/schedule-summary.dto';
import { ShowtimesService } from '../showtimes.service';

/** Admin showtime reads and writes — the whole surface lives under `/admin/showtimes`. */
@ApiTags('Admin Showtimes')
@UseInterceptors(CacheInterceptor)
@Controller('admin/showtimes')
export class AdminShowtimesController {
  constructor(private readonly showtimesService: ShowtimesService) {}

  // ─── Admin reads (Bearer or refresh cookie via AdminReadAuthGuard) ───

  @Get('schedule')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: day schedule — cinemas → rooms → showtimes + occupancy',
  })
  @ApiResponse({ status: 200, description: 'Schedule hierarchy for one date' })
  async getSchedule(@Query() query: ScheduleDateDto) {
    return new SuccessResponse(
      await this.showtimesService.getAdminSchedule(query.date),
    );
  }

  @Get('schedule/summary')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: per-day showtime counts for a date range' })
  @ApiResponse({ status: 200, description: 'Date/count pairs' })
  async getScheduleSummary(@Query() query: ScheduleSummaryDto) {
    return new SuccessResponse(
      await this.showtimesService.getAdminScheduleSummary(query.from, query.to),
    );
  }

  @Get('slot-templates')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: static slot ladders for the seed flow' })
  getSlotTemplates() {
    return new SuccessResponse(this.showtimesService.getSlotTemplates());
  }

  @Get(':id/seats')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: per-seat live status (free/held/booked/checked_in)',
  })
  @ApiResponse({ status: 200, description: 'Seat rows with statuses' })
  async getShowtimeSeats(@Param('id', ParseUUIDPipe) id: string) {
    return new SuccessResponse(
      await this.showtimesService.getAdminShowtimeSeats(id),
    );
  }

  // ─── Writes ─────────────────────────────────────────────────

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

  @Post('seed')
  @Roles('ADMIN')
  @ApiOperation({
    summary:
      'Admin: auto-program the rolling schedule (dryRun previews, never inserts)',
  })
  @ApiBody({ type: SeedShowtimesDto })
  @ApiResponse({ status: 201, description: 'Seed summary' })
  async seedShowtimes(@Body() dto: SeedShowtimesDto) {
    return new SuccessResponse(await this.showtimesService.seedShowtimes(dto));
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
