import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Body,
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
import { CreateCinemaDto } from '../dto/create-cinema.dto';
import { UpdateCinemaDto } from '../dto/update-cinema.dto';

@ApiTags('Cinemas')
@UseInterceptors(CacheInterceptor)
@Controller('cinemas')
export class CinemasController {
  constructor(private readonly cinemasService: CinemasService) {}

  // ─── Admin management ─────────────────────────────────────────

  @Get('admin')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: cinemas with room + showtime/seats counts' })
  @ApiResponse({ status: 200, description: 'All cinemas with counts' })
  async getAdminCinemas() {
    const cinemas = await this.cinemasService.getAdminCinemas();
    return new SuccessResponse(cinemas);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a cinema' })
  @ApiBody({ type: CreateCinemaDto })
  @ApiResponse({ status: 201, description: 'Cinema created' })
  async createCinema(@Body() dto: CreateCinemaDto) {
    const cinema = await this.cinemasService.createCinema(dto);
    return new SuccessResponse(cinema);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: rename/move-badge a cinema' })
  @ApiResponse({ status: 200, description: 'Cinema updated' })
  @ApiResponse({ status: 404, description: 'Cinema not found' })
  async updateCinema(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCinemaDto,
  ) {
    const cinema = await this.cinemasService.updateCinema(id, dto);
    return new SuccessResponse(cinema);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: delete an empty cinema (no rooms)' })
  @ApiResponse({ status: 200, description: 'Cinema deleted' })
  @ApiResponse({ status: 409, description: 'IN_USE (rooms still exist)' })
  async deleteCinema(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.cinemasService.deleteCinema(id);
    return new SuccessResponse(result);
  }

  // ─── Public reads ─────────────────────────────────────────────

  @Get()
  @Public()
  @Cache(600, 'cinemas:list')
  @ApiOperation({ summary: 'List cinemas with rooms' })
  @ApiResponse({ status: 200, description: 'Returns cinemas' })
  async getAllCinemas() {
    const cinemas = await this.cinemasService.getAllCinemas();
    return new SuccessResponse(cinemas);
  }

  @Get(':id')
  @Public()
  @Cache(600, 'cinemas:detail')
  @ApiOperation({ summary: 'Get cinema detail by ID' })
  @ApiResponse({ status: 200, description: 'Returns cinema detail' })
  @ApiResponse({ status: 404, description: 'Cinema not found' })
  async getCinemaById(@Param('id', ParseUUIDPipe) id: string) {
    const cinema = await this.cinemasService.getCinemaById(id);
    return new SuccessResponse(cinema);
  }
}
