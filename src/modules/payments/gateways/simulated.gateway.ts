import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { GatewaySignatureError } from '../errors/gateway-signature.error';
import type { BuildSimulatedIpnInput } from '../interfaces/build-simulated-ipn-input.interface';
import type { CreateGatewayPaymentInput } from '../interfaces/create-gateway-payment-input.interface';
import type { GatewayIpn } from '../interfaces/gateway-ipn.interface';
import type { GatewayRefund } from '../interfaces/gateway-refund.interface';
import type { GatewayRefundRequest } from '../interfaces/gateway-refund-request.interface';
import type { GatewayStatus } from '../interfaces/gateway-status.interface';
import type { PaymentGateway } from '../interfaces/payment-gateway.interface';
import type { SimulatedIpnPayload } from '../interfaces/simulated-ipn-payload.interface';
import type { GatewayPayment } from '../types/gateway-payment.type';
import type { SimulatedOutcome } from '../types/simulated-outcome.type';
import { resolveSimulatedFailReason } from '../utils/simulated-result-code.util';

/**
 * Demo provider. It is not a stub: it signs payloads with the same field
 * order and HMAC-SHA256 scheme MoMo uses, so the IPN → verify → settle path
 * exercised in development is the code that will run against a real gateway.
 */
export const SIMULATED_PARTNER_CODE = 'SIMULATED';

const SIMULATED_ACCESS_KEY = 'simulated-access-key';
const DEFAULT_SIMULATED_SECRET =
  'prime-seat-simulated-gateway-secret-not-a-real-key';

const OUTCOMES: Record<
  SimulatedOutcome,
  { resultCode: number; message: string }
> = {
  success: { resultCode: 0, message: 'Success' },
  failure: { resultCode: 1002, message: 'Payment declined' },
  cancelled: { resultCode: 1003, message: 'Payment cancelled by user' },
};

@Injectable()
export class SimulatedGateway implements PaymentGateway {
  readonly provider = 'simulated' as const;
  private readonly secret: string;

  constructor(configService: ConfigService) {
    this.secret =
      configService.get<string>('SIMULATED_GATEWAY_SECRET') ||
      DEFAULT_SIMULATED_SECRET;
  }

  createPayment(input: CreateGatewayPaymentInput): Promise<GatewayPayment> {
    return Promise.resolve({
      kind: 'qr',
      qrPayload: [
        SIMULATED_PARTNER_CODE,
        input.orderId,
        input.amount,
        this.checksum(input.orderId, input.amount),
      ].join('|'),
      deeplink: null,
      // Demo mode has no hosted checkout: the app itself is the checkout page.
      payUrl: input.redirectUrl,
      expiresAt: input.expiresAt,
    });
  }

  /**
   * Builds the webhook the "provider" would send. Kept on the gateway because
   * only the demo provider can mint its own payloads; the handler that
   * consumes it is provider-agnostic.
   */
  buildIpnPayload(input: BuildSimulatedIpnInput): SimulatedIpnPayload {
    const outcome = OUTCOMES[input.outcome];
    const unsigned: Omit<SimulatedIpnPayload, 'signature'> = {
      partnerCode: SIMULATED_PARTNER_CODE,
      orderId: input.orderId,
      requestId: input.requestId,
      amount: input.amount,
      transId: `SIM-${input.orderId}`,
      resultCode: outcome.resultCode,
      message: outcome.message,
      orderInfo: input.orderInfo ?? 'PrimeSeat demo payment',
      orderType: 'wallet',
      payType: 'qr',
      extraData: '',
      responseTime: (input.now ?? new Date()).getTime(),
    };
    return { ...unsigned, signature: this.sign(unsigned) };
  }

  verifyIpn(payload: unknown): GatewayIpn {
    const parsed = this.parsePayload(payload);
    if (!this.isSignatureValid(parsed)) {
      throw new GatewaySignatureError();
    }

    // The demo provider mints its own codes from a closed set, so every
    // non-zero code here is a real refusal (never an intermediate state).
    const passed = parsed.resultCode === 0;
    return {
      orderId: parsed.orderId,
      providerTransactionId: parsed.transId,
      amount: parsed.amount,
      outcome: passed ? 'success' : 'failure',
      failReason: passed ? null : resolveSimulatedFailReason(parsed.resultCode),
      occurredAt: new Date(parsed.responseTime),
      raw: { ...parsed },
    };
  }

  /** Demo state only moves through an explicit settle, so there is nothing to poll. */
  queryStatus(): Promise<GatewayStatus | null> {
    return Promise.resolve(null);
  }

  refund(input: GatewayRefundRequest): Promise<GatewayRefund> {
    return Promise.resolve({
      succeeded: true,
      providerRefundId: `SIM-RFND-${input.requestId}`,
      failureReason: null,
    });
  }

  private checksum(orderId: string, amount: number): string {
    return crypto
      .createHmac('sha256', this.secret)
      .update(`${orderId}|${amount}`)
      .digest('base64url')
      .slice(0, 16);
  }

  private sign(payload: Omit<SimulatedIpnPayload, 'signature'>): string {
    return crypto
      .createHmac('sha256', this.secret)
      .update(this.buildRawString(payload))
      .digest('hex');
  }

  /** Field order is load-bearing: reordering changes the digest. */
  private buildRawString(
    payload: Omit<SimulatedIpnPayload, 'signature'>,
  ): string {
    return [
      `accessKey=${SIMULATED_ACCESS_KEY}`,
      `amount=${payload.amount}`,
      `extraData=${payload.extraData}`,
      `orderId=${payload.orderId}`,
      `orderInfo=${payload.orderInfo}`,
      `orderType=${payload.orderType}`,
      `partnerCode=${payload.partnerCode}`,
      `payType=${payload.payType}`,
      `requestId=${payload.requestId}`,
      `responseTime=${payload.responseTime}`,
      `resultCode=${payload.resultCode}`,
      `transId=${payload.transId}`,
    ].join('&');
  }

  private isSignatureValid(payload: SimulatedIpnPayload): boolean {
    const expected = Buffer.from(this.sign(payload), 'utf8');
    const provided = Buffer.from(payload.signature, 'utf8');
    return (
      provided.length === expected.length &&
      crypto.timingSafeEqual(provided, expected)
    );
  }

  private parsePayload(payload: unknown): SimulatedIpnPayload {
    if (typeof payload !== 'object' || payload === null) {
      throw new GatewaySignatureError('Payment webhook payload is malformed');
    }

    const value = payload as Partial<SimulatedIpnPayload>;
    const isValid =
      typeof value.partnerCode === 'string' &&
      typeof value.orderId === 'string' &&
      value.orderId.length > 0 &&
      typeof value.requestId === 'string' &&
      typeof value.amount === 'number' &&
      Number.isInteger(value.amount) &&
      value.amount > 0 &&
      typeof value.transId === 'string' &&
      typeof value.resultCode === 'number' &&
      typeof value.message === 'string' &&
      typeof value.orderInfo === 'string' &&
      typeof value.orderType === 'string' &&
      typeof value.payType === 'string' &&
      typeof value.extraData === 'string' &&
      typeof value.responseTime === 'number' &&
      Number.isFinite(value.responseTime) &&
      typeof value.signature === 'string';

    if (!isValid) {
      throw new GatewaySignatureError('Payment webhook payload is malformed');
    }
    return value as SimulatedIpnPayload;
  }
}
