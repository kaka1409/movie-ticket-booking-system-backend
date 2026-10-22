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
  @ApiOperation({ summary: 'List payment methods (static catalog)' })
  @ApiResponse({ status: 200, description: 'Returns payment method options' })
  getAllPaymentMethods(@Query() query: LangQueryDto) {
    const methods = this.paymentsService.getAllPaymentMethods(
      resolveLocale(query.lang),
    );
    return new SuccessResponse(methods);
  }
}
