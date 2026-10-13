import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

export interface QrPayload {
  ticketId: string;
  qrToken: string;
}

/**
 * Ticket QR credentials. Two layers:
 *
 * 1. `qrToken` — 256-bit random bearer credential, stored on the ticket row.
 *    Revocation is a DB state change (`revokedAt`), never a secret rotation.
 * 2. Scan payload — `ticketId.qrToken.signature`, HMAC-bound with
 *    `TICKET_QR_SECRET` so a token lifted from one QR cannot be transplanted
 *    onto another ticket id. Verified with `timingSafeEqual`.
 *
 * The secret is deliberately separate from `JWT_SECRET`: rotating session
 * keys must not invalidate QR codes already printed on tickets.
 */
@Injectable()
export class TicketQrService {
  private readonly secret: string;

  constructor(configService: ConfigService) {
    // Validated fail-fast at boot (min 32 chars) by env.validation.ts.
    this.secret = configService.getOrThrow<string>('TICKET_QR_SECRET');
  }

  /** Fresh credential for a newly issued ticket (43 base64url chars). */
  mintQrToken(): string {
    return crypto.randomBytes(32).toString('base64url');
  }

  /** What the frontend renders as the QR code. */
  buildQrScanPayload(ticketId: string, qrToken: string): string {
    return `${ticketId}.${qrToken}.${this.signQrScanPayload(ticketId, qrToken)}`;
  }

  /**
   * Split + authenticate a scanned payload. Returns the parts on success,
   * `null` on any tampering — the caller still checks the DB row
   * (`status`, `revokedAt`), because revocation lives there, not here.
   */
  verifyQrScanPayload(payload: string): QrPayload | null {
    const parts = payload.split('.');
    if (parts.length !== 3) return null;
    const [ticketId, qrToken, signature] = parts;
    if (!ticketId || !qrToken || !signature) return null;

    const expected = this.signQrScanPayload(ticketId, qrToken);
    if (signature.length !== expected.length) return null;
    const valid = crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expected),
    );
    return valid ? { ticketId, qrToken } : null;
  }

  private signQrScanPayload(ticketId: string, qrToken: string): string {
    return crypto
      .createHmac('sha256', this.secret)
      .update(`${ticketId}.${qrToken}`)
      .digest('base64url');
  }
}
