import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';
import { CinemasService } from './cinemas.service';

@ApiTags('Cinemas')
@Public()
@Controller('cinemas')
export class CinemasController {
  constructor(private readonly cinemasService: CinemasService) {}

  @Get()
  @ApiOperation({ summary: 'Get all cinemas with room information' })
  @ApiResponse({
    status: 200,
    description: 'Returns list of all cinemas',
  })
  async getAllCinemas() {
    const cinemas = await this.cinemasService.getAllCinemas();
    return new SuccessResponse(cinemas);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get cinema detail by ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns cinema detail',
  })
  @ApiResponse({ status: 404, description: 'Cinema not found' })
  async getCinemaById(@Param('id', ParseUUIDPipe) id: string) {
    const cinema = await this.cinemasService.getCinemaById(id);
    return new SuccessResponse(cinema);
  }
}
