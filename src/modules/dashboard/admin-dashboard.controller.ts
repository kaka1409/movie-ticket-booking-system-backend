import {
  Controller,
  Get,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { DashboardService } from './dashboard.service';

/**
 * Admin dashboard reporting surface — read-only aggregates for the console
 * landing page. Every route is a GET guarded by `AdminReadAuthGuard` so server
 * components can read it with only the refresh cookie.
 *
 * `@Cache` TTL *is* the freshness contract: aggregates span nearly every
 * table, so invalidating on each write would mean touching half the app —
 * a short TTL self-heals instead. Live feeds get the shortest TTL.
 */
@ApiTags('Admin Dashboard')
@ApiBearerAuth('JWT-auth')
@Controller('admin/dashboard')
@UseInterceptors(CacheInterceptor)
export class AdminDashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('metrics')
  @Cache(60, 'dashboard:metrics')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary:
      'Admin: KPI summary (7d/30d/12m) + revenue/attendance analytics series',
  })
  @ApiResponse({ status: 200, description: 'Dashboard metrics payload' })
  async getMetrics() {
    return new SuccessResponse(await this.dashboardService.getMetrics());
  }

  @Get('top-movies')
  @Cache(60, 'dashboard:top-movies')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: top box office movies over the last 30 days',
  })
  @ApiResponse({ status: 200, description: 'Ranked movie performances' })
  async getTopMovies(@Query() query: LangQueryDto) {
    return new SuccessResponse(
      await this.dashboardService.getTopMovies(query.lang),
    );
  }

  @Get('live-showtimes')
  @Cache(30, 'dashboard:live-showtimes')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: "Admin: today's showtimes with seat fill and check-in counts",
  })
  @ApiResponse({ status: 200, description: 'Live showtime monitor rows' })
  async getLiveShowtimes() {
    return new SuccessResponse(await this.dashboardService.getLiveShowtimes());
  }

  @Get('live-bookings')
  @Cache(30, 'dashboard:live-bookings')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: latest bookings feed' })
  @ApiResponse({ status: 200, description: 'Recent booking rows' })
  async getLiveBookings() {
    return new SuccessResponse(await this.dashboardService.getLiveBookings());
  }

  @Get('action-queue')
  @Cache(60, 'dashboard:action-queue')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: counts of items needing operator attention',
  })
  @ApiResponse({ status: 200, description: 'Action queue counts' })
  async getActionQueue() {
    return new SuccessResponse(await this.dashboardService.getActionQueue());
  }

  @Get('payment-health')
  @Cache(60, 'dashboard:payment-health')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: per-method payment stats (30d) + gateway/demo state',
  })
  @ApiResponse({ status: 200, description: 'Payment health payload' })
  async getPaymentHealth() {
    return new SuccessResponse(await this.dashboardService.getPaymentHealth());
  }
}
