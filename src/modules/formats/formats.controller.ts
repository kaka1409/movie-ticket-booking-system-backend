import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';
import { FormatsService } from './formats.service';

@ApiTags('Formats')
@Public()
@Controller('formats')
export class FormatsController {
  constructor(private readonly formatsService: FormatsService) {}

  @Get()
  @ApiOperation({
    summary: 'List active showtime formats (movie filter options)',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns active formats ordered by sortOrder then name',
  })
  async getAllFormats() {
    const formats = await this.formatsService.findAll();
    return new SuccessResponse(formats);
  }
}
