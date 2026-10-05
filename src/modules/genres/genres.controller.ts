import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SuccessResponse } from 'src/common/response/success.response';
import { GenresService } from './genres.service';

@ApiTags('Genres')
@Controller('genres')
export class GenresController {
  constructor(private readonly genresService: GenresService) {}

  @Get()
  @ApiOperation({ summary: 'List active genres (movie filter options)' })
  @ApiResponse({
    status: 200,
    description: 'Returns active genres ordered by sortOrder then name',
  })
  async getAllGenres() {
    const genres = await this.genresService.findAll();
    return new SuccessResponse(genres);
  }
}
