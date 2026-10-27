import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBody } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { Roles } from 'src/common/decorators/roles.decorator';
import { AdminReadAuthGuard } from 'src/common/guards/admin-read-auth.guard';
import { Cache } from 'src/common/decorators/cache.decorator';
import { CacheInterceptor } from 'src/common/interceptors/cache.interceptor';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { PaymentsService } from '../services/payments.service';
import { UpdatePaymentMethodDto } from '../dto/update-payment-method.dto';

@ApiTags('Payments')
@UseInterceptors(CacheInterceptor)
@Controller('payment-methods')
export class PaymentMethodsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // ─── Admin management (before any future param routes) ────────

  @Get('all')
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

  // ─── Public read ──────────────────────────────────────────────

  @Get()
  @Public()
  @Cache(300, 'payment-methods:list')
  @ApiOperation({ summary: 'List payment methods (catalog from the database)' })
  @ApiResponse({ status: 200, description: 'Returns payment method options' })
  async getAllPaymentMethods(@Query() query: LangQueryDto) {
    const methods = await this.paymentsService.getAllPaymentMethods(
      resolveLocale(query.lang),
    );
    // `meta.demo` tells the app whether the demo controls are usable, so the
    // QR page never has to discover it by sending a request that 403s.
    return new SuccessResponse(methods, {
      demo: this.paymentsService.isDemoMode,
    });
  }
}
