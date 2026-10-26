import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import type { QrPayload } from '../interfaces/qr-payload.interface';

/** QR credentials: (1) qrToken — 256-bit bearer on row, revocation = revokedAt state change; (2) scan payload ticketId.qrToken.HMAC(TICKET_QR_SECRET, timingSafeEqual) binding token to id. Secret ≠ JWT_SECRET so session rotation never kills printed QRs. */
@Injectable()
export class TicketQrService {
  private readonly logger = new Logger(TicketQrService.name);
  private readonly secret: string;

  constructor(configService: ConfigService) {
    this.secret = configService.getOrThrow<string>('TICKET_QR_SECRET');
  }

  mintQrToken(): string {
    const token = crypto.randomBytes(32).toString('base64url');
    this.logger.debug(`qr token minted length=${token.length}`);
    return token;
  }

  buildQrScanPayload(ticketId: string, qrToken: string): string {
    return `${ticketId}.${qrToken}.${this.signQrScanPayload(ticketId, qrToken)}`;
  }

  /** Split + authenticate scan payload → parts or null on tamper. Caller still checks DB (status/revokedAt) — revocation lives there. */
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
