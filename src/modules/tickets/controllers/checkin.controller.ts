import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from 'src/common/decorators/current-user';
import type { AuthenticatedUser } from 'src/common/types/authenticated-user.type';
import { Roles } from 'src/common/decorators/roles.decorator';
import { SuccessResponse } from 'src/common/response/success.response';
import { CheckinDto } from '../dto/checkin.dto';
import { TicketCheckinService } from '../services/ticket-checkin.service';

/**
 * Gate surface. Staff-only: the global auth guard requires a Bearer token and
 * `RolesGuard` (already an APP_GUARD) rejects anything but ADMIN. The same
 * controller prefix as `TicketsController` keeps the route under `/tickets`.
 */
@ApiTags('Check-in')
@ApiBearerAuth('JWT-auth')
@Controller('tickets')
export class CheckinController {
  constructor(private readonly checkinService: TicketCheckinService) {}

  @Post('check-in')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Gate scan — verify the QR payload and mark the ticket used',
  })
  @ApiResponse({
    status: 201,
    description: 'Ticket checked in (status "used")',
  })
  @ApiResponse({
    status: 409,
    description: 'Already used / expired / not active / before showtime start',
  })
  async checkIn(
    @Body() dto: CheckinDto,
    @CurrentUser() staff: AuthenticatedUser,
  ) {
    const result = await this.checkinService.checkIn(dto.payload, staff.id);
    return new SuccessResponse(result);
  }
}
