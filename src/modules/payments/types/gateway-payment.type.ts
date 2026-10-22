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
