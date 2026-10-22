import type { PaymentFailReason } from 'src/generated/prisma/client';

/** Provider result codes → why the payment failed. `0` never reaches here. */
export function resolveSimulatedFailReason(
  resultCode: number,
): PaymentFailReason {
  switch (resultCode) {
    case 1001:
      return 'insufficient_funds';
    case 1002:
    case 1006:
      return 'payment_declined';
    case 1003:
    case 1017:
      return 'user_cancelled';
    default:
      return 'gateway_error';
  }
}
