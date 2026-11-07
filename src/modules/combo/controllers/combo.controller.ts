import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { ComboService } from '../combo.service';

@ApiTags('Combo')
@UseInterceptors(CacheInterceptor)
@Controller('combos')
export class ComboController {
  constructor(private readonly comboService: ComboService) {}

  // ─── Public reads ─────────────────────────────────────────────

  @Get()
  @Public()
  @Cache(1800, 'combos:all')
  @ApiOperation({ summary: 'List combos (snack step)' })
  @ApiResponse({ status: 200, description: 'Returns all combos' })
  async getAllCombos(@Query() query: LangQueryDto) {
    const combos = await this.comboService.getAllCombos(query);
    return new SuccessResponse(combos);
  }
}
