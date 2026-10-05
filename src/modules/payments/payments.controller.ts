import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user';
import { SuccessResponse } from 'src/common/response/success.response';
import { PaymentsService } from './payments.service';
import { PayDto } from './dto/pay.dto';

@ApiTags('Payments')
@ApiBearerAuth('JWT-auth')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post(':bookingId/pay')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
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
}
