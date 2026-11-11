import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBody } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { SeatsService } from '../services/seats.service';
import { CreateSeatTypeDto } from '../dto/create-seat-type.dto';
import { UpdateSeatTypeDto } from '../dto/update-seat-type.dto';

/**
 * Seat-type catalog behind the admin room-layout editor and price management.
 * Names stay inside the canonical set (`Standard`/`VIP`/`SweetBox`) because the
 * public seat map derives cell kind and SweetBox pairing from them.
 *
 * Reads are `@Public` + `AdminReadAuthGuard` (cookie-capable); writes are
 * Bearer-only via the global JWT guard. No `@Cache` — the catalog is tiny and
 * a rename/price edit must be visible immediately.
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
    summary: 'Admin: seat types with seat/config usage counts',
  })
  @ApiResponse({ status: 200, description: 'Seat type catalog' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Administrator role required' })
  async getSeatTypes() {
    const seatTypes = await this.seatsService.getSeatTypeCatalog();
    return new SuccessResponse(seatTypes);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a seat type (canonical names only)' })
  @ApiBody({ type: CreateSeatTypeDto })
  @ApiResponse({ status: 201, description: 'Seat type created' })
  @ApiResponse({ status: 409, description: 'CONFLICT (name taken)' })
  async createSeatType(@Body() dto: CreateSeatTypeDto) {
    const seatType = await this.seatsService.createSeatType(dto);
    return new SuccessResponse(seatType);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: rename a seat type / change its base price',
  })
  @ApiBody({ type: UpdateSeatTypeDto })
  @ApiResponse({ status: 200, description: 'Seat type updated' })
  @ApiResponse({ status: 404, description: 'Seat type not found' })
  @ApiResponse({ status: 409, description: 'CONFLICT (name taken)' })
  async updateSeatType(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSeatTypeDto,
  ) {
    const seatType = await this.seatsService.updateSeatType(id, dto);
    return new SuccessResponse(seatType);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: delete an unreferenced seat type' })
  @ApiResponse({ status: 200, description: 'Seat type deleted' })
  @ApiResponse({ status: 404, description: 'Seat type not found' })
  @ApiResponse({ status: 409, description: 'IN_USE (seats/configs exist)' })
  async deleteSeatType(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.seatsService.deleteSeatType(id);
    return new SuccessResponse(result);
  }
}
