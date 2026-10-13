import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Get,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { Public } from 'src/common/decorators/public';
import { CurrentUser } from 'src/common/decorators/current-user';
import { SuccessResponse } from 'src/common/response/success.response';
import { CreateBookingDto } from './dto/create-booking.dto';
import { BookingsService } from './bookings.service';

@ApiTags('Bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Create booking (server pricing, seats committed in one transaction)',
  })
  @ApiResponse({
    status: 201,
    description: 'Returns full BookingDetail (contract §4.11)',
  })
  @ApiResponse({
    status: 409,
    description: 'SEAT_TAKEN / INVALID_STATE (showtime past)',
  })
  @ApiResponse({
    status: 404,
    description: 'Showtime/seats/combo/food not found',
  })
  async createBooking(
    @Body() dto: CreateBookingDto,
    @CurrentUser() user: { id: string },
  ) {
    const booking = await this.bookingsService.createBooking(user.id, dto);
    return new SuccessResponse(booking);
  }

  @Get(':id')
  @ApiBearerAuth('JWT-auth')
  // @Public skips the global Bearer guard; ReadAuthGuard below resolves
  // Bearer OR the refreshToken cookie (FE status pages forward cookies only).
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({
    summary:
      'Booking detail — accepts Bearer access token OR refreshToken cookie',
  })
  @ApiResponse({ status: 200, description: 'Returns BookingDetail' })
  @ApiResponse({
    status: 404,
    description: 'Booking not found or owned by someone else',
  })
  async getBookingDetail(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string },
  ) {
    const booking = await this.bookingsService.getBookingDetail(id, user.id);
    return new SuccessResponse(booking);
  }
}
