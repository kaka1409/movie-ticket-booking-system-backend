import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from 'src/common/decorators/current-user';
import { SuccessResponse } from 'src/common/response/success.response';
import { PaymentsService } from '../services/payments.service';
import { PaymentIntentService } from '../services/payment-intent.service';
import type { PaymentOutcome } from '../interfaces/payment-outcome.interface';
import { PaymentIpnService } from '../services/payment-ipn.service';
import { PayDto } from '../dto/pay.dto';
import { CreatePaymentIntentDto } from '../dto/create-payment-intent.dto';
import { SimulatePaymentDto } from '../dto/simulate-payment.dto';
import { Idempotent } from '../../../common/decorators/idempotent.decorator';

@ApiTags('Payments')
@ApiBearerAuth('JWT-auth')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly paymentIntentService: PaymentIntentService,
    private readonly paymentIpnService: PaymentIpnService,
  ) {}

  // ── Transfer charges ────────────────────────────────────────────────────
  // Declared before the `:bookingId` routes so a literal path can never be
  // mistaken for an id (segment counts already differ, this is belt + braces).

  @Post('transfers/:transferId/create')
  @HttpCode(HttpStatus.OK)
  @Idempotent('payments.createTransferIntent')
  @ApiOperation({
    summary: "Open the recipient's charge for an accepted transfer (QR intent)",
  })
  @ApiResponse({
    status: 200,
    description: 'Returns the PaymentIntent (transferId is set)',
  })
  @ApiResponse({
    status: 409,
    description: 'TRANSFER_NOT_PENDING / INVALID_STATE (window closed)',
  })
  @ApiResponse({ status: 404, description: 'Transfer not found or not mine' })
  @ApiResponse({ status: 502, description: 'SERVICE_UNAVAILABLE' })
  async createTransferIntent(
    @Param('transferId', ParseUUIDPipe) transferId: string,
    @Body() dto: CreatePaymentIntentDto,
    @CurrentUser() user: { id: string },
  ) {
    const intent = await this.paymentIntentService.createTransferIntent(
      user.id,
      transferId,
      dto.method,
    );
    return new SuccessResponse(intent);
  }

  @Get('transfers/:transferId/intent')
  @ApiOperation({
    summary: 'Read the live/recent intent of a transfer (page reload)',
  })
  @ApiResponse({ status: 200, description: 'Returns the PaymentIntent' })
  @ApiResponse({ status: 404, description: 'Transfer not found or not mine' })
  async getTransferIntent(
    @Param('transferId', ParseUUIDPipe) transferId: string,
    @CurrentUser() user: { id: string },
  ) {
    const intent = await this.paymentIntentService.getTransferIntent(
      user.id,
      transferId,
    );
    return new SuccessResponse(intent);
  }

  @Post('transfers/:transferId/simulate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Demo only: answer the transfer intent as the provider would',
  })
  @ApiResponse({
    status: 200,
    description:
      'Returns { settlement, bookingStatus, ticketId, transferId, refundId, intent }',
  })
  @ApiResponse({ status: 403, description: 'Not in demo mode' })
  @ApiResponse({ status: 409, description: 'INVALID_STATE — no open intent' })
  @ApiResponse({ status: 404, description: 'Transfer not found or not mine' })
  async simulateTransferPayment(
    @Param('transferId', ParseUUIDPipe) transferId: string,
    @Body() dto: SimulatePaymentDto,
    @CurrentUser() user: { id: string },
  ) {
    const outcome = await this.paymentIpnService.simulateTransfer(
      user.id,
      transferId,
      dto.outcome,
    );
    return new SuccessResponse(
      await this.withTransferIntent(user.id, transferId, outcome),
    );
  }

  @Post('transfers/:transferId/sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reconcile the transfer charge with the provider',
  })
  @ApiResponse({
    status: 200,
    description:
      'Returns { settlement, bookingStatus, ticketId, transferId, refundId, intent }',
  })
  @ApiResponse({ status: 404, description: 'Transfer or attempt not found' })
  async syncTransferPayment(
    @Param('transferId', ParseUUIDPipe) transferId: string,
    @CurrentUser() user: { id: string },
  ) {
    const outcome = await this.paymentIpnService.syncTransfer(
      user.id,
      transferId,
    );
    return new SuccessResponse(
      await this.withTransferIntent(user.id, transferId, outcome),
    );
  }

  // ── Booking charges ────────────────────────────────────────────────────

  @Post(':bookingId/create')
  @HttpCode(HttpStatus.OK)
  @Idempotent('payments.createIntent')
  @ApiOperation({
    summary: 'Open a payment intent and return the QR the app renders itself',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns the PaymentIntent (kind qr | redirect)',
  })
  @ApiResponse({ status: 409, description: 'BOOKING_EXPIRED / INVALID_STATE' })
  @ApiResponse({ status: 404, description: 'Booking not found or not owned' })
  @ApiResponse({ status: 502, description: 'SERVICE_UNAVAILABLE' })
  async createIntent(
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Body() dto: CreatePaymentIntentDto,
    @CurrentUser() user: { id: string },
  ) {
    const intent = await this.paymentIntentService.createIntent(
      user.id,
      bookingId,
      dto.method,
    );
    return new SuccessResponse(intent);
  }

  @Get(':bookingId/intent')
  @ApiOperation({ summary: 'Read the current intent (survives a page reload)' })
  @ApiResponse({ status: 200, description: 'Returns the PaymentIntent' })
  @ApiResponse({ status: 404, description: 'Booking not found or not owned' })
  async getIntent(
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @CurrentUser() user: { id: string },
  ) {
    const intent = await this.paymentIntentService.getIntent(
      user.id,
      bookingId,
    );
    return new SuccessResponse(intent);
  }

  @Post(':bookingId/simulate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Demo only: answer the open intent as the provider would (IPN path)',
  })
  @ApiResponse({
    status: 200,
    description:
      'Returns { settlement, bookingStatus, ticketId, refundId, intent }',
  })
  @ApiResponse({ status: 403, description: 'Not in demo mode' })
  @ApiResponse({ status: 409, description: 'INVALID_STATE — no open intent' })
  @ApiResponse({ status: 404, description: 'Booking not found or not owned' })
  async simulatePayment(
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Body() dto: SimulatePaymentDto,
    @CurrentUser() user: { id: string },
  ) {
    const outcome = await this.paymentIpnService.simulate(
      user.id,
      bookingId,
      dto.outcome,
    );
    return new SuccessResponse(
      await this.withIntent(user.id, bookingId, outcome),
    );
  }

  @Post(':bookingId/sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reconcile the attempt with the provider (webhook never arrived)',
  })
  @ApiResponse({
    status: 200,
    description:
      'Returns { settlement, bookingStatus, ticketId, refundId, intent }',
  })
  @ApiResponse({ status: 404, description: 'Booking or attempt not found' })
  async syncPayment(
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @CurrentUser() user: { id: string },
  ) {
    const outcome = await this.paymentIpnService.sync(user.id, bookingId);
    return new SuccessResponse(
      await this.withIntent(user.id, bookingId, outcome),
    );
  }

  @Post(':bookingId/pay')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Pay for a pending booking (server simulation, contract §4.10)',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns { status, transactionRef, reason }',
  })
  @ApiResponse({ status: 409, description: 'BOOKING_EXPIRED / INVALID_STATE' })
  @ApiResponse({ status: 404, description: 'Booking not found or not owned' })
  async payBooking(
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Body() dto: PayDto,
    @CurrentUser() user: { id: string },
  ) {
    const result = await this.paymentsService.payBooking(
      user.id,
      bookingId,
      dto.method,
    );
    return new SuccessResponse(result);
  }

  /** One wire shape for both demo routes: what happened + where the page stands. */
  private async withIntent(
    userId: string,
    bookingId: string,
    outcome: PaymentOutcome,
  ) {
    const intent = await this.paymentIntentService.getIntent(userId, bookingId);
    return { ...outcome, intent };
  }

  /** Same envelope for a transfer charge: the outcome plus the refreshed intent. */
  private async withTransferIntent(
    userId: string,
    transferId: string,
    outcome: PaymentOutcome,
  ) {
    const intent = await this.paymentIntentService.getTransferIntent(
      userId,
      transferId,
    );
    return { ...outcome, intent };
  }
}
