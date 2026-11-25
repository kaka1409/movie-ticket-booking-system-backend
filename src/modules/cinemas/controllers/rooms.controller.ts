import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { CinemasService } from '../cinemas.service';
import { CreateRoomDto } from '../dto/create-room.dto';
import { UpdateRoomDto } from '../dto/update-room.dto';
import { SetSeatLayoutDto } from '../dto/set-seat-layout.dto';

/**
 * Room management — admin only, so no @Public here at all. Lives under the
 * `/admin` route group; kept in a separate controller from the cinemas admin
 * surface because rooms are their own aggregate (module has 2 controllers →
 * `controllers/` folder).
 */
@ApiTags('Rooms')
@UseInterceptors(CacheInterceptor)
@Controller('admin/rooms')
export class RoomsController {
  constructor(private readonly cinemasService: CinemasService) {}

  @Get(':id')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: room detail with showtime/seat counts' })
  @ApiResponse({ status: 200, description: 'Room detail' })
  @ApiResponse({ status: 404, description: 'Room not found' })
  async getRoom(@Param('id', ParseUUIDPipe) id: string) {
    const room = await this.cinemasService.getRoom(id);
    return new SuccessResponse(room);
  }

  @Get(':id/seat-layout')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: current seat layout of a room (write payload shape)',
  })
  @ApiResponse({
    status: 200,
    description:
      'Rows with seat-type-labelled segments ([] before the first write)',
  })
  @ApiResponse({ status: 404, description: 'Room not found' })
  async getSeatLayout(@Param('id', ParseUUIDPipe) id: string) {
    const layout = await this.cinemasService.getSeatLayout(id);
    return new SuccessResponse(layout);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a room inside a cinema' })
  @ApiBody({ type: CreateRoomDto })
  @ApiResponse({ status: 201, description: 'Room created' })
  @ApiResponse({ status: 404, description: 'Cinema not found' })
  async createRoom(@Body() dto: CreateRoomDto) {
    const room = await this.cinemasService.createRoom(dto);
    return new SuccessResponse(room);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: rename a room / move it to another cinema' })
  @ApiResponse({ status: 200, description: 'Room updated' })
  @ApiResponse({ status: 404, description: 'Room or cinema not found' })
  async updateRoom(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoomDto,
  ) {
    const room = await this.cinemasService.updateRoom(id, dto);
    return new SuccessResponse(room);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: delete a showtime-free room' })
  @ApiResponse({ status: 200, description: 'Room deleted' })
  @ApiResponse({ status: 409, description: 'ROOM_IN_USE (showtimes exist)' })
  async deleteRoom(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.cinemasService.deleteRoom(id);
    return new SuccessResponse(result);
  }

  @Post(':id/seat-layout')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Admin: replace the room seat layout (RoomSeatConfig + derived Seat rows, one transaction)',
  })
  @ApiBody({ type: SetSeatLayoutDto })
  @ApiResponse({
    status: 200,
    description:
      'Layout written — answers the stored layout (same shape as GET)',
  })
  @ApiResponse({
    status: 409,
    description: 'ROOM_IN_USE (room already scheduled)',
  })
  async setSeatLayout(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetSeatLayoutDto,
  ) {
    const layout = await this.cinemasService.setSeatLayout(id, dto);
    return new SuccessResponse(layout);
  }
}
