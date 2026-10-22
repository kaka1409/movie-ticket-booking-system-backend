import {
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
import { CurrentUser } from 'src/common/decorators/current-user';
import type { AuthenticatedUser } from 'src/common/types/authenticated-user.type';
import { ReadAuthGuard } from 'src/common/guards/read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { GetNotificationsDto } from './dto/get-notifications.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('JWT-auth')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: "Get current user's notifications (newest first)" })
  @ApiResponse({
    status: 200,
    description: 'Notifications with unread count + pagination',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getNotifications(
    @Query() query: GetNotificationsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.notificationsService.getNotifications(
      user.id,
      query,
    );
    return new SuccessResponse(result.items, result.pagination);
  }

  @Patch('read-all')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Mark all notifications as read' })
  @ApiResponse({ status: 200, description: 'Number of rows updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async markAllRead(@CurrentUser() user: AuthenticatedUser) {
    const result = await this.notificationsService.markAllRead(user.id);
    return new SuccessResponse(result);
  }

  @Patch(':id/read')
  @Public()
  @UseGuards(ReadAuthGuard)
  @ApiOperation({ summary: 'Mark a single notification as read' })
  @ApiParam({
    name: 'id',
    description: 'UUID of the notification',
    example: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  })
  @ApiResponse({ status: 200, description: 'Notification marked as read' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Notification not found' })
  async markRead(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.notificationsService.markRead(user.id, id);
    return new SuccessResponse(result);
  }
}
