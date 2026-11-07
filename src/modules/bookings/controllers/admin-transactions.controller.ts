import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { CurrentUser } from 'src/common/decorators/current-user';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import type { AuthenticatedUser } from 'src/common/types/authenticated-user.type';
import { BookingsService } from '../bookings.service';
import { AdminGetTransactionsDto } from '../dto/admin-get-transactions.dto';
import { AdminCancelBookingDto } from '../dto/admin-cancel-booking.dto';

/**
 * Admin transaction surface — a booking is the order record; its payments,
 * ticket and refunds are read through it. `export` is declared before `:id`
 * so the literal path can never be parsed as a booking id.
 */
@ApiTags('Admin Transactions')
@ApiBearerAuth('JWT-auth')
@Controller('admin/transactions')
export class AdminTransactionsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: transaction table (bookings + payment + ticket state)',
  })
  @ApiResponse({ status: 200, description: 'Paginated admin transactions' })
  async getAdminTransactions(@Query() query: AdminGetTransactionsDto) {
    const { transactions, pagination } =
      await this.bookingsService.getAdminTransactions(query);
    return new SuccessResponse({ transactions }, pagination);
  }

  @Get('export')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="transactions.csv"')
  @ApiOperation({
    summary:
      'Admin: export the filtered transaction table as CSV (max 5000 rows)',
  })
  async exportAdminTransactions(@Query() query: AdminGetTransactionsDto) {
    return this.bookingsService.exportAdminTransactionsCsv(query);
  }

  @Get(':id')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: transaction detail — all payments, refunds and ticket',
  })
  @ApiParam({ name: 'id', description: 'Booking id' })
  @ApiResponse({ status: 200, description: 'Admin transaction detail' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  async getAdminTransactionDetail(@Param('id', ParseUUIDPipe) id: string) {
    const transaction =
      await this.bookingsService.getAdminTransactionDetail(id);
    return new SuccessResponse(transaction);
  }

  @Post(':id/cancel')
  @Roles('ADMIN')
  @ApiOperation({
    summary:
      'Admin: cancel a booking — pending orders close unpaid, paid orders refund through the ticket flow',
  })
  @ApiParam({ name: 'id', description: 'Booking id' })
  @ApiResponse({ status: 201, description: 'Booking cancelled' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiResponse({
    status: 409,
    description: 'INVALID_STATE / REFUND_NOT_ALLOWED',
  })
  async adminCancelBooking(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminCancelBookingDto,
  ) {
    const result = await this.bookingsService.adminCancelBooking(
      id,
      admin.id,
      dto.reason,
    );
    return new SuccessResponse(result);
  }
}
