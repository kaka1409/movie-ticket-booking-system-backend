import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MailMessage } from '../interfaces/mail-message.interface';
import type { MailSendResult } from '../types/mail-send-result.type';
import type { MailTransport } from '../interfaces/mail-transport.interface';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

function describeError(error: unknown): string {
  // AbortSignal.timeout rejects with a DOMException, which is not an Error
  // subclass — read `message` structurally before falling back to String().
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String(error.message);
  }
  return String(error);
}

/**
 * Resend adapter (https://resend.com/docs/api-reference/emails/send-email).
 * One POST per message; the optional `Idempotency-Key` header makes a retried
 * outbox row safe — Resend dedupes on it instead of sending twice.
 *
 * Every failure mode (network, timeout, non-2xx, malformed body) is a
 * `{ success: false }` result, never a throw: the outbox worker reads the
 * result to mark the row and decide on a retry.
 */
@Injectable()
export class ResendMailTransport implements MailTransport {
  private readonly logger = new Logger(ResendMailTransport.name);
  private readonly apiKey: string;
  private readonly timeoutMs: number;

  constructor(configService: ConfigService) {
    this.apiKey = configService.get<string>('RESEND_API_KEY') ?? '';
    this.timeoutMs =
      Number(configService.get<string>('RESEND_TIMEOUT_MS')) || 10_000;
  }

  async send(message: MailMessage): Promise<MailSendResult> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
    };
    if (message.idempotencyKey) {
      headers['Idempotency-Key'] = message.idempotencyKey;
    }

    let response: Response;
    try {
      response = await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          from: message.from,
          to: message.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const reason = describeError(error);
      this.logger.warn(`resend unreachable: to=${message.to} error=${reason}`);
      return { success: false, error: `resend request failed: ${reason}` };
    }

    const payload: unknown = await response.json().catch(() => null);
    const isRecord =
      typeof payload === 'object' &&
      payload !== null &&
      !Array.isArray(payload);
    if (!response.ok) {
      const detail =
        isRecord && 'message' in payload && typeof payload.message === 'string'
          ? payload.message
          : `HTTP ${response.status}`;
      this.logger.warn(
        `resend refused: to=${message.to} status=${response.status} error=${detail}`,
      );
      return {
        success: false,
        error: `resend HTTP ${response.status}: ${detail}`,
      };
    }

    const providerMessageId =
      isRecord && 'id' in payload && typeof payload.id === 'string'
        ? payload.id
        : undefined;

    return { success: true, providerMessageId };
  }
}
