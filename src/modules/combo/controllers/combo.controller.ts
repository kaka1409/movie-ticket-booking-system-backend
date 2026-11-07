import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBody } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { ComboService } from './combo.service';
import { CreateComboDto } from './dto/create-combo.dto';
import { UpdateComboDto } from './dto/update-combo.dto';

@ApiTags('Combo')
@UseInterceptors(CacheInterceptor)
@Controller('combos')
export class ComboController {
  constructor(private readonly comboService: ComboService) {}

  // ─── Admin management ─────────────────────────────────────────

  @Get('admin')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: all combos incl. inactive + usage counts' })
  @ApiResponse({ status: 200, description: 'Admin combo table' })
  async getAdminCombos() {
    const combos = await this.comboService.getAdminCombos();
    return new SuccessResponse(combos);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a combo' })
  @ApiBody({ type: CreateComboDto })
  @ApiResponse({ status: 201, description: 'Combo created' })
  async createCombo(@Body() dto: CreateComboDto) {
    const combo = await this.comboService.createCombo(dto);
    return new SuccessResponse(combo);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: edit a combo / toggle isActive' })
  @ApiResponse({ status: 200, description: 'Combo updated' })
  @ApiResponse({ status: 404, description: 'Combo not found' })
  async updateCombo(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateComboDto,
  ) {
    const combo = await this.comboService.updateCombo(id, dto);
    return new SuccessResponse(combo);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: delete an unreferenced combo' })
  @ApiResponse({ status: 200, description: 'Combo deleted' })
  @ApiResponse({ status: 409, description: 'IN_USE (booking history)' })
  async deleteCombo(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.comboService.deleteCombo(id);
    return new SuccessResponse(result);
  }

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
