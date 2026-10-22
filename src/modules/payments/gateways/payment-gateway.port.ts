import type { PaymentFailReason } from 'src/generated/prisma/client';

/**
 * One adapter per provider. The registry maps a wire method (`momo`, `vnpay`)
 * onto a provider, because demo mode funnels every method through
 * `simulated` — a gateway is not the same thing as the method the user picks.
 */
export type PaymentProviderId = 'simulated' | 'momo' | 'vnpay';

export interface CreateGatewayPaymentInput {
  /** Our order id; the provider stores it and echoes it back in the webhook. */
  orderId: string;
  /** Provider-side idempotency: a retried create reuses it (one order, one charge). */
  requestId: string;
  amount: number;
  description: string;
  expiresAt: Date;
  redirectUrl: string;
  ipnUrl: string;
}

/** How the client finishes paying — differs per provider, so it is part of the contract. */
export type GatewayPayment =
  | {
      kind: 'qr';
      /** Encoded into the QR the app renders itself (no redirect). */
      qrPayload: string;
      /** Wallet-app deep link, when the provider offers one. */
      deeplink: string | null;
      payUrl: string;
      expiresAt: Date;
    }
  | { kind: 'redirect'; payUrl: string; expiresAt: Date };

/**
 * What a signature-checked notification says about the money.
 *
 * `pending` exists because providers report intermediate states too (MoMo's
 * `1000` waiting-for-user, `9000` authorised-but-not-captured). Treating those
 * as a failure would record a decline for a charge that may still be captured —
 * so the handler acks them and writes nothing.
 */
export type GatewayIpnOutcome = 'success' | 'failure' | 'pending';

export interface GatewayIpn {
  orderId: string;
  providerTransactionId: string;
  amount: number;
  outcome: GatewayIpnOutcome;
  /** Set only with `outcome: 'failure'`. */
  failReason: PaymentFailReason | null;
  /** Provider clock, when it reports one. */
  occurredAt: Date | null;
  /** Persisted verbatim for audit; never logged in full. */
  raw: Record<string, unknown>;
}

export interface GatewayStatus {
  orderId: string;
  providerTransactionId: string | null;
  amount: number | null;
  succeeded: boolean;
  failReason: PaymentFailReason | null;
}

export interface GatewayRefundRequest {
  /** Original order id: providers key a refund off the charge, not the refund. */
  orderId: string;
  providerTransactionId: string;
  /** Provider-side idempotency for the refund itself. */
  requestId: string;
  amount: number;
  description: string;
}

export interface GatewayRefund {
  succeeded: boolean;
  providerRefundId: string | null;
  failureReason: string | null;
}

export interface PaymentGateway {
  readonly provider: PaymentProviderId;
  createPayment(input: CreateGatewayPaymentInput): Promise<GatewayPayment>;
  /** Authenticates the payload before anything else reads it. */
  verifyIpn(payload: unknown): GatewayIpn;
  /** Reconciliation path for a client that never saw the webhook. */
  queryStatus(orderId: string): Promise<GatewayStatus | null>;
  refund(input: GatewayRefundRequest): Promise<GatewayRefund>;
}
