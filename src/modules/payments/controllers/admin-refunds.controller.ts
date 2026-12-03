import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { SuccessResponse } from 'src/common/response/success.response';
import { PaymentsService } from '../services/payments.service';
import { AdminGetRefundsDto } from '../dto/admin-get-refunds.dto';

/**
 * Admin refund surface — read the outbox table and requeue terminal
 * failures. Reads accept Bearer-or-cookie like every admin read; the retry
 * write is Bearer-only via the global JWT guard.
 */
@ApiTags('Admin Refunds')
@ApiBearerAuth('JWT-auth')
@Controller('admin/refunds')
export class AdminRefundsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: refund table (status/method/customer joins)',
  })
  @ApiResponse({ status: 200, description: 'Paginated admin refunds' })
  async getAdminRefunds(@Query() query: AdminGetRefundsDto) {
    const { refunds, pagination } =
      await this.paymentsService.getAdminRefunds(query);
    return new SuccessResponse({ refunds }, pagination);
  }

  @Get(':id')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: one refund with charge + booking detail' })
  @ApiResponse({ status: 200, description: 'Refund detail' })
  @ApiResponse({ status: 404, description: 'Unknown refund id' })
  async getAdminRefund(@Param('id', ParseUUIDPipe) id: string) {
    const refund = await this.paymentsService.getAdminRefund(id);
    return new SuccessResponse(refund);
  }

  @Post(':id/retry')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: requeue a failed refund for the dispatch worker',
  })
  @ApiResponse({ status: 200, description: 'Refund requeued (pending)' })
  @ApiResponse({ status: 404, description: 'Unknown refund id' })
  @ApiResponse({ status: 409, description: 'Refund is not in failed state' })
  async retryAdminRefund(@Param('id', ParseUUIDPipe) id: string) {
    const refund = await this.paymentsService.retryAdminRefund(id);
    return new SuccessResponse(refund);
  }
}
