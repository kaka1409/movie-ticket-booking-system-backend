import type { PaymentProviderId } from '../types/payment-provider-id.type';
import type { GatewayPayment } from '../types/gateway-payment.type';
import type { CreateGatewayPaymentInput } from './create-gateway-payment-input.interface';
import type { GatewayIpn } from './gateway-ipn.interface';
import type { GatewayRefund } from './gateway-refund.interface';
import type { GatewayRefundRequest } from './gateway-refund-request.interface';
import type { GatewayStatus } from './gateway-status.interface';

export interface PaymentGateway {
  readonly provider: PaymentProviderId;
  createPayment(input: CreateGatewayPaymentInput): Promise<GatewayPayment>;
  /** Authenticates the payload before anything else reads it. */
  verifyIpn(payload: unknown): GatewayIpn;
  /** Reconciliation path for a client that never saw the webhook. */
  queryStatus(orderId: string): Promise<GatewayStatus | null>;
  refund(input: GatewayRefundRequest): Promise<GatewayRefund>;
}
