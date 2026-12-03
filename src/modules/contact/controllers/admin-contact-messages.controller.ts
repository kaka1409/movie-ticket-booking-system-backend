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
import { ContactService } from '../contact.service';
import { AdminContactMessagesQueryDto } from '../dto/admin-contact-messages-query.dto';
import { UpdateContactMessageStatusDto } from '../dto/update-contact-message-status.dto';

/** Admin contact inbox — list reads accept the refresh cookie, writes are Bearer-only. */
@ApiTags('Admin Contact')
@ApiBearerAuth('JWT-auth')
@Controller('admin/contact-messages')
export class AdminContactMessagesController {
  constructor(private readonly contactService: ContactService) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: contact messages, newest first, optional status filter',
  })
  @ApiResponse({ status: 200, description: 'Paginated contact messages' })
  async list(@Query() query: AdminContactMessagesQueryDto) {
    const { messages, pagination } =
      await this.contactService.listAdminMessages(query);
    return new SuccessResponse({ messages }, pagination);
  }

  @Patch(':id/status')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: move a contact message through triage' })
  @ApiParam({ name: 'id', description: 'Contact message id' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  @ApiResponse({ status: 400, description: 'Unknown status value' })
  @ApiResponse({ status: 404, description: 'Contact message not found' })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateContactMessageStatusDto,
  ) {
    const updated = await this.contactService.updateStatus(id, dto.status);
    return new SuccessResponse(updated);
  }
}
