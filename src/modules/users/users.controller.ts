import { Controller, Get, Patch, Body } from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { CurrentUser } from 'src/common/decorators/current-user';

type AuthenticatedUser = {
  id: string;
  role?: string;
};

@ApiTags('Users')
@ApiBearerAuth('JWT-auth')
@Controller('user')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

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
}
