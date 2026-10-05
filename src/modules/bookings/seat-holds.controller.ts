import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Put,
  Query,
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
import { GetSeatHoldDto, UpsertSeatHoldsDto } from './dto/seat-holds.dto';
import { SeatHoldsService } from './seat-holds.service';

@ApiTags('Seat holds')
@ApiBearerAuth('JWT-auth')
@Controller('seat-holds')
@UseGuards(JwtAuthGuard)
export class SeatHoldsController {
  constructor(private readonly seatHoldsService: SeatHoldsService) {}

  @Put()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Create/refresh the caller seat holds (set-replacement, TTL 360s)',
  })
  @ApiResponse({ status: 200, description: 'Returns seatIds + expiresAt' })
  @ApiResponse({
    status: 409,
    description: 'SEAT_TAKEN — seat held by someone else',
  })
  @ApiResponse({ status: 404, description: 'Showtime or seats not found' })
  async upsertHolds(
    @Body() dto: UpsertSeatHoldsDto,
    @CurrentUser() user: { id: string },
  ) {
    const hold = await this.seatHoldsService.upsertHolds(
      user.id,
      dto.showtimeId,
      dto.seatIds,
    );
    return new SuccessResponse(hold);
  }

  @Get()
  @ApiOperation({
    summary: 'Caller live hold for a showtime (restore after refresh)',
  })
  @ApiResponse({ status: 200, description: 'Empty hold when none — never 404' })
  async getHold(
    @Query() query: GetSeatHoldDto,
    @CurrentUser() user: { id: string },
  ) {
    const hold = await this.seatHoldsService.getHold(user.id, query.showtimeId);
    return new SuccessResponse(hold);
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Release the caller holds for a showtime' })
  @ApiResponse({ status: 200, description: 'Returns { released: boolean }' })
  async releaseHolds(
    @Query() query: GetSeatHoldDto,
    @CurrentUser() user: { id: string },
  ) {
    const result = await this.seatHoldsService.releaseHolds(
      user.id,
      query.showtimeId,
    );
    return new SuccessResponse(result);
  }
}
