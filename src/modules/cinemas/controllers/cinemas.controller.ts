import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { CinemasService } from '../cinemas.service';

@ApiTags('Cinemas')
@UseInterceptors(CacheInterceptor)
@Controller('cinemas')
export class CinemasController {
  constructor(private readonly cinemasService: CinemasService) {}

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
