import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBody } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { PaymentsService } from '../services/payments.service';
import { UpdatePaymentMethodDto } from '../dto/update-payment-method.dto';

/** Admin payment-method catalog — the whole surface lives under `/admin/payment-methods`. */
@ApiTags('Admin Payment Methods')
@UseInterceptors(CacheInterceptor)
@Controller('admin/payment-methods')
export class AdminPaymentMethodsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @Public()
  @UseGuards(AdminReadAuthGuard)
  @Roles('ADMIN')
  @ApiOperation({
    summary:
      'Admin: full catalog (inactive rows + adapter state, unlocalized names)',
  })
  @ApiResponse({ status: 200, description: 'Admin payment method table' })
  async getAdminPaymentMethods() {
    const methods = await this.paymentsService.getAdminPaymentMethods();
    return new SuccessResponse(methods);
  }

  @Patch(':id')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Admin: edit labels/sortOrder/isActive of a method',
  })
  @ApiBody({ type: UpdatePaymentMethodDto })
  @ApiResponse({ status: 200, description: 'Method updated' })
  @ApiResponse({ status: 404, description: 'Unknown method id' })
  async updatePaymentMethod(
    @Param('id') id: string,
    @Body() dto: UpdatePaymentMethodDto,
  ) {
    const method = await this.paymentsService.updatePaymentMethod(id, dto);
    return new SuccessResponse(method);
  }
}
