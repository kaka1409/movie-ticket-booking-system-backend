import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { CastService } from '../cast.service';
import { CreateMovieCastDto } from '../dto/create-movie-cast.dto';
import { UpdateMovieCastDto } from '../dto/update-movie-cast.dto';

@ApiTags('Cast')
@UseInterceptors(CacheInterceptor)
@Controller('admin/movies')
export class MovieCastController {
  constructor(private readonly castService: CastService) {}

  @Get(':slug/cast')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: ordered cast list of a movie' })
  @ApiParam({ name: 'slug', description: 'Movie slug' })
  @ApiResponse({ status: 200, description: 'Movie cast entries' })
  async getMovieCast(@Param('slug') slug: string) {
    const cast = await this.castService.getMovieCast(slug);
    return new SuccessResponse(cast);
  }

  @Post(':slug/cast')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: attach a cast member (reused by name if known)',
  })
  @ApiParam({ name: 'slug', description: 'Movie slug' })
  @ApiResponse({ status: 201, description: 'Cast entry created' })
  @ApiResponse({ status: 409, description: 'Already linked to the movie' })
  @ApiBody({ type: CreateMovieCastDto })
  async addMovieCast(
    @Param('slug') slug: string,
    @Body() dto: CreateMovieCastDto,
  ) {
    const cast = await this.castService.addMovieCast(slug, dto);
    return new SuccessResponse(cast);
  }

  @Patch(':slug/cast/:castId')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: edit role/image of a cast entry + sort order',
  })
  @ApiParam({ name: 'slug', description: 'Movie slug' })
  @ApiParam({ name: 'castId', description: 'CastMember id' })
  @ApiResponse({ status: 200, description: 'Cast entry updated' })
  @ApiResponse({
    status: 404,
    description: 'Cast member not found in this movie',
  })
  async updateMovieCast(
    @Param('slug') slug: string,
    @Param('castId') castId: string,
    @Body() dto: UpdateMovieCastDto,
  ) {
    const cast = await this.castService.updateMovieCast(slug, castId, dto);
    return new SuccessResponse(cast);
  }

  @Delete(':slug/cast/:castId')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: detach a cast member from the movie' })
  @ApiParam({ name: 'slug', description: 'Movie slug' })
  @ApiParam({ name: 'castId', description: 'CastMember id' })
  @ApiResponse({ status: 200, description: 'Cast entry removed' })
  @ApiResponse({
    status: 404,
    description: 'Cast member not found in this movie',
  })
  async deleteMovieCast(
    @Param('slug') slug: string,
    @Param('castId') castId: string,
  ) {
    const result = await this.castService.deleteMovieCast(slug, castId);
    return new SuccessResponse(result);
  }
}
