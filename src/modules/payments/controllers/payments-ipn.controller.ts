import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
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

  /**
   * VNPay delivers its IPN as a GET with the signed parameters in the query
   * string, and requires HTTP 200 with its own ack body — not the POST
   * route's empty 204. A signature failure still throws, so VNPay retries.
   */
  @Get('ipn/:provider')
  @Public()
  @SkipThrottle()
  @RawResponse()
  @ApiOperation({
    summary: 'Provider webhook (IPN, GET): verify the signature, then settle',
  })
  @ApiResponse({
    status: 200,
    description: 'VNPay ack: {"RspCode":"00","Message":"Confirm Success"}',
  })
  @ApiResponse({
    status: 400,
    description: 'INVALID_SIGNATURE / amount mismatch',
  })
  @ApiResponse({ status: 404, description: 'Unknown order or provider' })
  async handleIpnGet(
    @Param('provider') provider: string,
    @Query() query: unknown,
  ): Promise<{ RspCode: string; Message: string }> {
    await this.paymentIpnService.handleIpn(provider, query);
    return { RspCode: '00', Message: 'Confirm Success' };
  }
}
