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
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { CurrentUser } from 'src/common/decorators/current-user';
import type { AuthenticatedUser } from 'src/common/decorators/current-user';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { GetTicketsDto } from './dto/get-tickets.dto';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { ModifyTicketDto } from './dto/modify-ticket.dto';
import { TicketsService } from './services/tickets.service';
import { TicketTransferService } from './services/ticket-transfer.service';
import { TicketModifyService } from './services/ticket-modify.service';
import { TicketRefundService } from './services/ticket-refund.service';

/**
 * Tickets — the entitlement half of paid bookings. Every route is @Public()
 * with ReadAuthGuard underneath (Bearer OR refresh cookie), because the
 * frontend's server components forward cookies only — same pattern as
 * `GET /bookings/:id`.
 */
@ApiTags('Tickets')
@ApiBearerAuth('JWT-auth')
@Controller('tickets')
export class TicketsController {
  constructor(
    private readonly ticketsService: TicketsService,
    private readonly transferService: TicketTransferService,
    private readonly modifyService: TicketModifyService,
    private readonly refundService: TicketRefundService,
  ) {}

  @Get('upcoming')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({
    summary: 'My usable tickets (active + paid + show not ended)',
  })
  @ApiResponse({ status: 200, description: 'Paginated TicketSummary list' })
  async getUpcomingTickets(
    @Query() query: GetTicketsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const { items, pagination } = await this.ticketsService.getUpcomingTickets(
      user.id,
      query.page ?? 1,
      query.limit ?? 12,
    );
    return new SuccessResponse(items, pagination);
  }

  @Get('past')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'My past tickets (used/cancelled/refunded/ended)' })
  @ApiResponse({ status: 200, description: 'Paginated TicketSummary list' })
  async getPastTickets(
    @Query() query: GetTicketsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const { items, pagination } = await this.ticketsService.getPastTickets(
      user.id,
      query.page ?? 1,
      query.limit ?? 12,
    );
    return new SuccessResponse(items, pagination);
  }

  @Get(':id')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Ticket detail + signed QR payload' })
  @ApiResponse({ status: 200, description: 'Returns TicketDetail' })
  @ApiResponse({ status: 404, description: 'Ticket not found or not mine' })
  async getTicketDetail(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const ticket = await this.ticketsService.getTicketDetail(id, user.id);
    return new SuccessResponse(ticket);
  }

  @Get(':id/modify/eligible-showtimes')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Showtimes this ticket can move to (same movie)' })
  @ApiResponse({ status: 200, description: 'Eligible showtime options' })
  async getEligibleShowtimes(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const options = await this.modifyService.getEligibleShowtimes(id, user.id);
    return new SuccessResponse(options);
  }

  @Post(':id/transfer')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Open a transfer (kills the QR until decided)' })
  @ApiResponse({ status: 201, description: 'Pending transfer created' })
  @ApiResponse({ status: 422, description: 'RECIPIENT_NOT_FOUND' })
  async createTransfer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateTransferDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const transfer = await this.transferService.createTicketTransfer(
      id,
      user.id,
      dto,
    );
    return new SuccessResponse(transfer);
  }

  @Delete(':id/transfer')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Sender cancels the pending transfer (QR re-arms)' })
  @ApiResponse({ status: 200, description: 'Transfer cancelled' })
  async cancelTransfer(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.transferService.cancelTicketTransfer(id, user.id);
    return new SuccessResponse(result);
  }

  @Post('transfers/:transferId/accept')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Recipient accepts — ownership moves' })
  @ApiResponse({ status: 200, description: 'Transfer accepted' })
  async acceptTransfer(
    @Param('transferId', ParseUUIDPipe) transferId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.transferService.acceptTicketTransfer(
      transferId,
      user.id,
    );
    return new SuccessResponse(result);
  }

  @Post('transfers/:transferId/decline')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Recipient declines — ticket stays with sender' })
  @ApiResponse({ status: 200, description: 'Transfer declined' })
  async declineTransfer(
    @Param('transferId', ParseUUIDPipe) transferId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.transferService.declineTicketTransfer(
      transferId,
      user.id,
    );
    return new SuccessResponse(result);
  }

  @Patch(':id/modify')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Change showtime and/or seats (delta settled)' })
  @ApiResponse({ status: 200, description: 'Modify result with price delta' })
  @ApiResponse({
    status: 409,
    description: 'SEAT_TAKEN / MODIFICATION_NOT_ALLOWED',
  })
  async modifyTicket(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ModifyTicketDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.modifyService.modifyTicketShowtimeAndSeats(
      id,
      user.id,
      dto,
    );
    return new SuccessResponse(result);
  }

  @Post(':id/cancel')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({
    summary: 'Cancel ticket + open refund (until 1h before show)',
  })
  @ApiResponse({
    status: 200,
    description: '{ success, refundStatus, refundAmount }',
  })
  @ApiResponse({
    status: 409,
    description: 'MODIFICATION_NOT_ALLOWED (inside 1h)',
  })
  async cancelTicket(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.refundService.cancelTicketWithRefund(id, user.id);
    return new SuccessResponse(result);
  }
}
