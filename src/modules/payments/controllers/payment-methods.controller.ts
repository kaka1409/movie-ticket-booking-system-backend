import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { PaymentsService } from '../services/payments.service';

@ApiTags('Payments')
@Public()
@Controller('payment-methods')
export class PaymentMethodsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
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
