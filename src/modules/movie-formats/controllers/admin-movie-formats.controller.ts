import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBody } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { MovieFormatsService } from '../movie-formats.service';
import { CreateFormatDto } from '../dto/create-format.dto';
import { UpdateFormatDto } from '../dto/update-format.dto';

/** Admin format management — the whole surface lives under `/admin/formats`. */
@ApiTags('Admin Movie Formats')
@UseInterceptors(CacheInterceptor)
@Controller('admin/formats')
export class AdminMovieFormatsController {
  constructor(private readonly movieFormatsService: MovieFormatsService) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: all formats incl. inactive + showtime usage',
  })
  @ApiResponse({ status: 200, description: 'Admin format table' })
  async getAdminFormats() {
    const formats = await this.movieFormatsService.getAdminFormats();
    return new SuccessResponse(formats);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a format' })
  @ApiBody({ type: CreateFormatDto })
  @ApiResponse({ status: 201, description: 'Format created' })
  @ApiResponse({ status: 409, description: 'Name already exists' })
  async createFormat(@Body() dto: CreateFormatDto) {
    const format = await this.movieFormatsService.createFormat(dto);
    return new SuccessResponse(format);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: edit a format / toggle isActive' })
  @ApiResponse({ status: 200, description: 'Format updated' })
  @ApiResponse({ status: 404, description: 'Format not found' })
  async updateFormat(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFormatDto,
  ) {
    const format = await this.movieFormatsService.updateFormat(id, dto);
    return new SuccessResponse(format);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: delete a format without showtimes' })
  @ApiResponse({ status: 200, description: 'Format deleted' })
  @ApiResponse({ status: 409, description: 'IN_USE (showtimes exist)' })
  async deleteFormat(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.movieFormatsService.deleteFormat(id);
    return new SuccessResponse(result);
  }
}
