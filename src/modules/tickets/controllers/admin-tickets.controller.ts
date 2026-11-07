import {
  Controller,
  Get,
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
import { Idempotent } from 'src/common/decorators/idempotent.decorator';
import { AdminGetTicketsDto } from '../dto/admin-get-tickets.dto';
import { TicketsService } from '../services/tickets.service';
import { TicketCheckinService } from '../services/ticket-checkin.service';
import { TicketRefundService } from '../services/ticket-refund.service';

/**
 * Admin ticket surface: browse entitlements, inspect one, check in by id, and
 * cancel/refund. Shares the `admin/tickets` prefix with CheckinController —
 * its `check-in` literal is a POST on a different path shape, so no ordering
 * hazard exists between the two controllers.
 */
@ApiTags('Admin Tickets')
@ApiBearerAuth('JWT-auth')
@Controller('admin/tickets')
export class AdminTicketsController {
  constructor(
    private readonly ticketsService: TicketsService,
    private readonly checkinService: TicketCheckinService,
    private readonly refundService: TicketRefundService,
  ) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: ticket table (status/date/owner filters, paginated)',
  })
  @ApiResponse({ status: 200, description: 'Paginated admin tickets' })
  async getAdminTickets(@Query() query: AdminGetTicketsDto) {
    const { tickets, pagination } =
      await this.ticketsService.getAdminTickets(query);
    return new SuccessResponse({ tickets }, pagination);
  }

  @Get(':id')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: ticket detail — owner, booking core and transfer history',
  })
  @ApiParam({ name: 'id', description: 'Ticket id' })
  @ApiResponse({ status: 200, description: 'Admin ticket detail' })
  @ApiResponse({ status: 404, description: 'Ticket not found' })
  async getAdminTicketDetail(@Param('id', ParseUUIDPipe) id: string) {
    const ticket = await this.ticketsService.getAdminTicketDetail(id);
    return new SuccessResponse(ticket);
  }

  @Post(':id/check-in')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: manual check-in by ticket id (QR scan stays on /check-in)',
  })
  @ApiParam({ name: 'id', description: 'Ticket id' })
  @ApiResponse({
    status: 201,
    description: 'Ticket checked in (status "used")',
  })
  @ApiResponse({
    status: 409,
    description: 'Already used / expired / not active / before showtime start',
  })
  async checkInById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() staff: AuthenticatedUser,
  ) {
    const result = await this.checkinService.checkInById(id, staff.id);
    return new SuccessResponse(result);
  }

  @Post(':id/cancel')
  @Roles('ADMIN')
  @Idempotent('tickets.admin-cancel')
  @ApiOperation({
    summary:
      'Admin: cancel a ticket — revokes the entitlement and refunds the current owner (reason admin_cancelled)',
  })
  @ApiParam({ name: 'id', description: 'Ticket id' })
  @ApiResponse({
    status: 201,
    description: '{ success, refundStatus, refundAmount }',
  })
  @ApiResponse({ status: 404, description: 'Ticket not found' })
  @ApiResponse({
    status: 409,
    description: 'TICKET_NOT_ACTIVE / INVALID_STATE',
  })
  async adminCancelTicket(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.refundService.adminCancelTicket(id);
    return new SuccessResponse(result);
  }
}
