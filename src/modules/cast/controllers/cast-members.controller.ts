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
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { CastService } from '../cast.service';
import { GetCastMembersDto } from '../dto/get-cast-members.dto';
import { CreateCastMemberDto } from '../dto/create-cast-member.dto';
import { UpdateCastMemberDto } from '../dto/update-cast-member.dto';

@ApiTags('Cast')
@Controller('admin/cast')
export class CastMembersController {
  constructor(private readonly castService: CastService) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: paginated cast members with linked-movie counts',
  })
  @ApiResponse({ status: 200, description: 'Paginated admin cast table' })
  async getAdminCastMembers(@Query() query: GetCastMembersDto) {
    const { members, pagination } =
      await this.castService.getAdminCastMembers(query);
    return new SuccessResponse(members, pagination);
  }

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: create a cast member (shared entity)' })
  @ApiBody({ type: CreateCastMemberDto })
  @ApiResponse({ status: 201, description: 'Cast member created' })
  @ApiResponse({ status: 409, description: 'Name already exists' })
  async createCastMember(@Body() dto: CreateCastMemberDto) {
    const member = await this.castService.createCastMember(dto);
    return new SuccessResponse(member);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: rename / re-photo a cast member (all movies update)',
  })
  @ApiResponse({ status: 200, description: 'Cast member updated' })
  @ApiResponse({ status: 404, description: 'Cast member not found' })
  async updateCastMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCastMemberDto,
  ) {
    const member = await this.castService.updateCastMember(id, dto);
    return new SuccessResponse(member);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: delete an unlinked cast member (409 when in use)',
  })
  @ApiResponse({ status: 200, description: 'Cast member deleted' })
  @ApiResponse({ status: 409, description: 'IN_USE (linked to movies)' })
  async deleteCastMember(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.castService.deleteCastMember(id);
    return new SuccessResponse(result);
  }
}
