import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from 'src/common/decorators/public';
import { RawResponse } from 'src/common/decorators/raw-response';
import { PaymentIpnService } from '../services/payment-ipn.service';

/**
 * Provider webhooks. A separate controller on purpose: the route is public,
 * unthrottled (a retry storm is legitimate traffic) and answers with the
 * provider's own ack shape instead of the `{ data }` envelope.
 */
@ApiTags('Payments')
@Controller('payments')
export class PaymentsIpnController {
  constructor(private readonly paymentIpnService: PaymentIpnService) {}

  @Post('ipn/:provider')
  @Public()
  @SkipThrottle()
  @RawResponse()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Provider webhook (IPN): verify the signature, then settle',
  })
  @ApiResponse({ status: 204, description: 'Acked — nothing to return' })
  @ApiResponse({
    status: 400,
    description: 'INVALID_SIGNATURE / amount mismatch',
  })
  @ApiResponse({ status: 404, description: 'Unknown order or provider' })
  async handleIpn(
    @Param('provider') provider: string,
    @Body() payload: unknown,
  ): Promise<void> {
    await this.paymentIpnService.handleIpn(provider, payload);
  }
}
