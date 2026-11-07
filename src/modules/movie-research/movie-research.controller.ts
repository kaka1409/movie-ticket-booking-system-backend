import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { MovieResearchService } from './movie-research.service';
import { UpdateCandidateDto } from './dto/update-candidate.dto';

@ApiTags('Movie Research')
@Controller('admin/movie-research')
export class MovieResearchController {
  constructor(private readonly service: MovieResearchService) {}

  @Get('candidates')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: list TMDB movie suggestions' })
  async candidates(@Query('status') status?: string) {
    return new SuccessResponse(await this.service.listCandidates(status));
  }

  @Get('runs')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: recent movie research runs' })
  async runs() {
    return new SuccessResponse(await this.service.listRuns());
  }

  @Post('runs')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: start movie research now' })
  run() {
    return new SuccessResponse(this.service.runNow());
  }

  @Post('backfill-trailers')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: backfill missing trailers from TMDB' })
  backfillTrailers() {
    return new SuccessResponse(this.service.backfillTrailers());
  }

  @Patch('candidates/:id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: reject or reopen a movie suggestion' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCandidateDto,
  ) {
    return new SuccessResponse(
      await this.service.reviewCandidate(id, body.status),
    );
  }

  @Post('candidates/:id/import')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a movie from a reviewed suggestion' })
  async import(@Param('id', ParseUUIDPipe) id: string) {
    return new SuccessResponse(await this.service.importCandidate(id));
  }
}
