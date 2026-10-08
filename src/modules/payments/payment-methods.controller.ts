import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public';
import { SuccessResponse } from 'src/common/response/success.response';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@Public()
@Controller('payment-methods')
export class PaymentMethodsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @ApiOperation({ summary: 'List payment methods (static catalog)' })
  @ApiResponse({ status: 200, description: 'Returns payment method options' })
  getPaymentMethods() {
    const methods = this.paymentsService.getPaymentMethods();
    return new SuccessResponse(methods);
  }
}
