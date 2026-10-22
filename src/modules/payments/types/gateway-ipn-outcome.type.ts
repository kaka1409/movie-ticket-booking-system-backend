/**
 * What a signature-checked notification says about the money.
 *
 * `pending` exists because providers report intermediate states too (MoMo's
 * `1000` waiting-for-user, `9000` authorised-but-not-captured). Treating those
 * as a failure would record a decline for a charge that may still be captured —
 * so the handler acks them and writes nothing.
 */
export type GatewayIpnOutcome = 'success' | 'failure' | 'pending';
