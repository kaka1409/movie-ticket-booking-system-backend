import {
  Body,
  Controller,
  Delete,
  FileTypeValidator,
  Get,
  HttpCode,
  HttpStatus,
  MaxFileSizeValidator,
  Param,
  ParseFilePipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { SuccessResponse } from 'src/common/response/success.response';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { SearchUserDto } from './dto/search-user.dto';
import { AdminGetUsersDto } from './dto/admin-get-users.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import type { AuthenticatedUser } from 'src/common/types/authenticated-user.type';
import { AVATAR_MAX_UPLOAD_BYTES } from './utils/normalize-avatar.util';

@ApiTags('Users')
@ApiBearerAuth('JWT-auth')
@Controller('user')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('search')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({
    summary: 'Look up a ticket-transfer recipient by exact email',
  })
  @ApiResponse({ status: 200, description: 'Returns the matching user' })
  @ApiResponse({ status: 404, description: 'No user with that email' })
  searchRecipient(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: SearchUserDto,
  ) {
    return this.usersService.getRecipientByEmail(query.email, user.id);
  }

  // ─── Admin management (declared after `search`, before `:id`) ──

  @Get('list')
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

  @Get()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'Returns user profile details' })
  @ApiResponse({
    status: 401,
    description: 'Not authenticated or invalid token',
  })
  getCurrentUserProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getUserById(user.id);
  }

  @Patch()
  @ApiOperation({ summary: 'Update user profile' })
  @ApiResponse({ status: 200, description: 'Profile updated successfully' })
  @ApiResponse({
    status: 401,
    description: 'Not authenticated or invalid token',
  })
  updateCurrentUserProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.updateUserById(user.id, updateUserDto);
  }

  // ─── Avatar (declared before any `:id` route) ───────────────────

  @Post('avatar')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: AVATAR_MAX_UPLOAD_BYTES } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({
    summary: 'Upload/replace the avatar (server normalizes to 512² WebP)',
  })
  @ApiResponse({ status: 200, description: 'Avatar stored, user returned' })
  @ApiResponse({
    status: 400,
    description: 'UNSUPPORTED_IMAGE / file too large',
  })
  @ApiResponse({ status: 502, description: 'MEDIA_UPLOAD_FAILED' })
  @ApiResponse({ status: 503, description: 'MEDIA_NOT_CONFIGURED' })
  uploadAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: AVATAR_MAX_UPLOAD_BYTES }),
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|webp|avif|gif|tiff)$/,
          }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    return this.usersService.uploadAvatar(user.id, file);
  }

  @Delete('avatar')
  @ApiOperation({
    summary: 'Remove the avatar (storage object is dropped too)',
  })
  @ApiResponse({ status: 200, description: 'Avatar cleared, user returned' })
  removeAvatar(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.removeAvatar(user.id);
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
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserRoleDto,
  ) {
    const updated = await this.usersService.updateUserRole(
      user.id,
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
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    const updated = await this.usersService.updateUserStatus(
      user.id,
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
