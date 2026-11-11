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
  Sse,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { MovieResearchService } from './movie-research.service';
import { RunResearchDto } from './dto/run-research.dto';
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

  @Get('models')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: list free OpenRouter models for research runs',
  })
  async models() {
    return new SuccessResponse(await this.service.listModels());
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
  run(@Body() body: RunResearchDto) {
    return new SuccessResponse(this.service.runNow(body.model));
  }

  @Sse('runs/:id/events')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: stream research run events (SSE)' })
  runEvents(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.runEventStream(id);
  }

  @Post('runs/:id/pause')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: pause the in-flight research run' })
  async pause(@Param('id', ParseUUIDPipe) id: string) {
    return new SuccessResponse(await this.service.pauseRun(id));
  }

  @Post('runs/:id/resume')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: resume a paused research run' })
  async resume(@Param('id', ParseUUIDPipe) id: string) {
    return new SuccessResponse(await this.service.resumeRun(id));
  }

  @Post('runs/:id/stop')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: stop the in-flight research run' })
  stop(@Param('id', ParseUUIDPipe) id: string) {
    return new SuccessResponse(this.service.stopRun(id));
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

  @Delete('candidates/:id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: delete a movie suggestion' })
  async delete(@Param('id', ParseUUIDPipe) id: string) {
    return new SuccessResponse(await this.service.deleteCandidate(id));
  }
}
