import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { SeatsService } from '../services/seats.service';

/**
 * Catalog behind the admin seat-layout editor: the editor can only build a room
 * from real type ids, so this is the one seat read that is not the public map.
 *
 * No `@Public` (the global guard demands a token) and no `@Cache` — a type
 * rename must be visible the next time the editor opens.
 */
@ApiTags('Seat types')
@Controller('admin/seat-types')
export class SeatTypesController {
  constructor(private readonly seatsService: SeatsService) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: seat types the room layout editor can assign',
  })
  @ApiResponse({ status: 200, description: 'Seat type catalog' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Administrator role required' })
  async getSeatTypes() {
    const seatTypes = await this.seatsService.getSeatTypeCatalog();
    return new SuccessResponse(seatTypes);
  }
}
