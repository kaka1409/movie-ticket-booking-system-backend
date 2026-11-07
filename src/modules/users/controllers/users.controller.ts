import {
  Body,
  Controller,
  Delete,
  FileTypeValidator,
  Get,
  HttpCode,
  HttpStatus,
  MaxFileSizeValidator,
  ParseFilePipe,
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
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { CurrentUser } from 'src/common/decorators/current-user';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { UsersService } from '../users.service';
import { UpdateUserDto } from '../dto/update-user.dto';
import { SearchUserDto } from '../dto/search-user.dto';
import type { AuthenticatedUser } from 'src/common/types/authenticated-user.type';
import { AVATAR_MAX_UPLOAD_BYTES } from '../utils/normalize-avatar.util';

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
}
