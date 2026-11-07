import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { CurrentUser } from 'src/common/decorators/current-user';
import type { AuthenticatedUser } from 'src/common/types/authenticated-user.type';
import { UsersService } from '../users.service';
import { AdminGetUsersDto } from '../dto/admin-get-users.dto';
import { UpdateUserRoleDto } from '../dto/update-user-role.dto';
import { UpdateUserStatusDto } from '../dto/update-user-status.dto';

/** Admin user management — the whole surface lives under `/admin/users`. */
@ApiTags('Admin Users')
@ApiBearerAuth('JWT-auth')
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: user table with search/role filter + pagination',
  })
  @ApiResponse({ status: 200, description: 'Paginated admin user table' })
  async getAdminUsers(@Query() query: AdminGetUsersDto) {
    const { users, pagination } = await this.usersService.getAdminUsers(query);
    return new SuccessResponse({ users }, pagination);
  }

  @Patch(':id/role')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: promote/demote a user (self-change refused)',
  })
  @ApiParam({ name: 'id', description: 'Target user id' })
  @ApiResponse({ status: 200, description: 'Role updated' })
  @ApiResponse({ status: 403, description: 'SELF_ROLE_CHANGE / FORBIDDEN' })
  @ApiResponse({ status: 409, description: 'Last active admin' })
  async updateUserRole(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserRoleDto,
  ) {
    const updated = await this.usersService.updateUserRole(
      requester.id,
      id,
      dto.role,
    );
    return new SuccessResponse(updated);
  }

  @Patch(':id/status')
  @Roles('ADMIN')
  @ApiOperation({
    summary:
      'Admin: ban/unban (revokes live sessions; login refused while banned)',
  })
  @ApiParam({ name: 'id', description: 'Target user id' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  @ApiResponse({ status: 403, description: 'SELF_ROLE_CHANGE (self-ban)' })
  async updateUserStatus(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    const updated = await this.usersService.updateUserStatus(
      requester.id,
      id,
      dto.status,
    );
    return new SuccessResponse(updated);
  }

  @Get(':id')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: user detail with booking count' })
  @ApiParam({ name: 'id', description: 'User id' })
  @ApiResponse({ status: 200, description: 'Admin user detail' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async getAdminUserById(@Param('id', ParseUUIDPipe) id: string) {
    const user = await this.usersService.getAdminUserById(id);
    return new SuccessResponse(user);
  }
}
