import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';
import { ComboService } from './combo.service';

@ApiTags('Combo')
@Public()
@Controller('combos')
export class ComboController {
  constructor(private readonly comboService: ComboService) {}

  @Get()
  @ApiOperation({ summary: 'List combos (snack step)' })
  @ApiResponse({ status: 200, description: 'Returns all combos' })
  async getAllCombos() {
    const combos = await this.comboService.getAllCombos();
    return new SuccessResponse(combos);
  }
}
