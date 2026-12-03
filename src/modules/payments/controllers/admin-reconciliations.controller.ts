import {
  Body,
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
import { AdminGetReconciliationsDto } from '../dto/admin-get-reconciliations.dto';
import { ResolveReconciliationDto } from '../dto/resolve-reconciliation.dto';

/**
 * Admin settlement-reconciliation surface — the operator queue for money
 * obligations whose refund target could not be proven automatically.
 * Reads accept Bearer-or-cookie like every admin read; the resolve write
 * is Bearer-only via the global JWT guard.
 */
@ApiTags('Admin Reconciliations')
@ApiBearerAuth('JWT-auth')
@Controller('admin/reconciliations')
export class AdminReconciliationsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: settlement reconciliation queue (oldest first)',
  })
  @ApiResponse({ status: 200, description: 'Paginated reconciliations' })
  async getAdminReconciliations(@Query() query: AdminGetReconciliationsDto) {
    const { reconciliations, pagination } =
      await this.paymentsService.getAdminReconciliations(query);
    return new SuccessResponse({ reconciliations }, pagination);
  }

  @Get(':id')
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Admin: one reconciliation with deal context' })
  @ApiResponse({ status: 200, description: 'Reconciliation detail' })
  @ApiResponse({ status: 404, description: 'Unknown reconciliation id' })
  async getAdminReconciliation(@Param('id', ParseUUIDPipe) id: string) {
    const reconciliation =
      await this.paymentsService.getAdminReconciliation(id);
    return new SuccessResponse(reconciliation);
  }

  @Post(':id/resolve')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: mark a reconciliation resolved (manual settlement)',
  })
  @ApiResponse({ status: 200, description: 'Reconciliation resolved' })
  @ApiResponse({ status: 404, description: 'Unknown reconciliation id' })
  @ApiResponse({ status: 409, description: 'Already resolved' })
  async resolveAdminReconciliation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveReconciliationDto,
  ) {
    const reconciliation =
      await this.paymentsService.resolveAdminReconciliation(id, dto);
    return new SuccessResponse(reconciliation);
  }
}
