import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import type { Prisma } from 'src/generated/prisma/client';
import { RedisLockService } from 'src/integrations/redis/redis-lock.service';
import { MailService } from 'src/integrations/mail/mail.service';
import { renderBookingETicket } from 'src/integrations/mail/templates/booking-eticket.template';
import type { BookingETicketParams } from 'src/integrations/mail/templates/interfaces/booking-eticket-params.interface';
import { renderRefundStatus } from 'src/integrations/mail/templates/refund-status.template';
import type { RenderedEmail } from 'src/integrations/mail/templates/interfaces/rendered-email.interface';
import { PaymentsRepository } from '../payments.repository';
import {
  formatETicketDate,
  formatETicketMoney,
  parseBookingETicketPayload,
} from '../utils/booking-eticket.util';
import {
  formatRefundOccurredAt,
  parseRefundStatusPayload,
} from '../utils/refund-status.util';
import type { BookingETicketPayload } from '../types/eticket-payload.type';
import type { RefundStatusPayload } from '../types/refund-status-payload.type';

/** Row shape `getEligibleEmailMessages` returns: the message plus its recipient. */
type EligibleEmailMessage = Prisma.EmailMessageGetPayload<{
  include: { user: { select: { email: true } } };
}>;

/** Kinds the worker knows how to render. */
const BOOKING_ETICKET_KIND = 'booking_eticket';
const REFUND_STATUS_KIND = 'refund_status';

/**
 * E-tickets always render in Vietnamese: the User model carries no locale
 * preference, and PrimeSeat is a VN-first product. If per-user locales ever
 * land, the snapshot's `lang` belongs on the payload, not here.
 */
const EMAIL_LOCALE = 'vn' as const;

/**
 * Drains the email outbox. Every EmailMessage row is a durable obligation;
 * this worker is the only place a mail transport call happens:
 *
 *   PENDING ──claim──▶ PROCESSING ──transport ok──▶ SUCCEEDED
 *                        │  └──unknown kind/payload──▶ FAILED (terminal)
 *                        └──send failure/throw──▶ PENDING (retry, capped)
 *
 * The claim/lease/fencing contract is identical to RefundDispatchService —
 * see its header for the full argument. The only difference is the provider
 * call: `MailService.sendEmail` never throws for expected failures, so a
 * `{ success: false }` result requeues like a transport throw, and
 * `idempotencyKey = emailMessage.id` lets the provider collapse retries of
 * the same row into one delivery.
 */
@Injectable()
export class EmailDispatchService {
  private readonly logger = new Logger(EmailDispatchService.name);

  /** Claims older than this are presumed dead and may be re-claimed. */
  private static readonly LEASE_MS = 5 * 60 * 1000;
  private static readonly BATCH_SIZE = 25;
  /**
   * Dispatch-attempt cap: `attempts` counts CLAIMS, so this bounds send
   * calls AND crash recoveries alike. The (MAX+1)-th claim fails the row
   * without calling the transport.
   */
  private static readonly MAX_ATTEMPTS = 8;

  constructor(
    private readonly paymentsRepository: PaymentsRepository,
    private readonly mailService: MailService,
    private readonly redisLock: RedisLockService,
    private readonly configService: ConfigService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async dispatchEmails() {
    await this.redisLock.withLock(
      'cron:mail:dispatch',
      120_000, // 2 minutes TTL
      async () => {
        const staleBefore = new Date(
          Date.now() - EmailDispatchService.LEASE_MS,
        );
        const messages = await this.paymentsRepository.getEligibleEmailMessages(
          staleBefore,
          EmailDispatchService.BATCH_SIZE,
        );
        for (const message of messages) {
          await this.processOne(message, staleBefore);
        }
      },
    );
  }

  private async processOne(message: EligibleEmailMessage, staleBefore: Date) {
    // The token IS the ownership proof for every write below. It is minted
    // per claim, so a re-claim after lease expiry always fences out the
    // previous owner.
    const claimToken = crypto.randomUUID();
    const claim = await this.paymentsRepository.claimEmailMessage(
      message.id,
      staleBefore,
      claimToken,
    );
    // Another worker (or a finishing twin) already owns this row.
    if (claim.count === 0 || claim.attempts === null) return;

    // The AUTHORITATIVE attempt number, read back by the claim itself — the
    // eligibility snapshot's `attempts` may be stale when dispatch
    // executions overlap (the cron lock TTL can expire mid-batch), so the
    // cap is decided on the database value, never the snapshot's.
    const attempt = claim.attempts;
    if (attempt > EmailDispatchService.MAX_ATTEMPTS) {
      // Crash- or error-looped row: end it terminally WITHOUT another send.
      // Still token-guarded — a newer owner may exist.
      const resolved = await this.resolve(message.id, claimToken, {
        status: 'FAILED',
        failureReason: `email attempts exhausted (${attempt})`,
        completedAt: new Date(),
      });
      if (resolved) {
        this.logger.error(
          `email abandoned after ${attempt} claims: message=${message.id} kind=${message.kind}`,
        );
      }
      return;
    }

    const outcome = this.renderForMessage(message);
    if ('failureReason' in outcome) {
      // Unknown kind, corrupt payload or a render crash can never become
      // sendable — retrying cannot invent a template.
      await this.fail(message.id, claimToken, outcome.failureReason);
      return;
    }
    const rendered = outcome.rendered;

    try {
      const result = await this.mailService.sendEmail({
        to: message.user.email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        // The row id IS the provider idempotency key: every retry of this
        // message collapses into one delivery, across re-claims and restarts.
        idempotencyKey: message.id,
      });
      const now = new Date();
      if (result.success) {
        const resolved = await this.resolve(message.id, claimToken, {
          status: 'SUCCEEDED',
          providerMessageId: result.providerMessageId ?? null,
          failureReason: null,
          completedAt: now,
        });
        if (!resolved) return; // lease was re-claimed mid-call; newer owner wins
        this.logger.log(
          `email sent: message=${message.id} kind=${message.kind} providerMessage=${result.providerMessageId ?? '-'}`,
        );
        return;
      }
      // Provider refused or transport failed: requeue with the failure
      // recorded. The attempt was already counted at claim time, so the cap
      // bounds poison rows.
      const resolved = await this.resolve(message.id, claimToken, {
        status: 'PENDING',
        failureReason: result.error,
      });
      if (!resolved) return; // newer owner already re-queued/claimed it
      this.logger.warn(
        `email send failed, requeued: message=${message.id} attempt=${attempt} error=${result.error}`,
      );
    } catch (error) {
      // sendEmail is contractually non-throwing for expected failures; a
      // throw here is a bug or an unexpected transport crash — same requeue.
      const reason = error instanceof Error ? error.message : 'unknown error';
      const resolved = await this.resolve(message.id, claimToken, {
        status: 'PENDING',
        failureReason: reason,
      });
      if (!resolved) return;
      this.logger.warn(
        `email attempt threw, requeued: message=${message.id} attempt=${attempt} error=${reason}`,
      );
    }
  }

  /**
   * kind → rendered mail, or the terminal failure reason. Payload parsing
   * and rendering are per-kind; the send path below is shared.
   */
  private renderForMessage(
    message: EligibleEmailMessage,
  ): { rendered: RenderedEmail } | { failureReason: string } {
    if (message.kind === BOOKING_ETICKET_KIND) {
      const payload = parseBookingETicketPayload(message.payload);
      if (!payload) {
        return { failureReason: 'unreadable booking_eticket payload' };
      }
      const rendered = this.renderETicket(payload);
      return rendered
        ? { rendered }
        : { failureReason: 'booking_eticket render failed' };
    }
    if (message.kind === REFUND_STATUS_KIND) {
      const payload = parseRefundStatusPayload(message.payload);
      if (!payload) {
        return { failureReason: 'unreadable refund_status payload' };
      }
      const rendered = this.renderRefundStatusEmail(payload);
      return rendered
        ? { rendered }
        : { failureReason: 'refund_status render failed' };
    }
    return { failureReason: `unknown kind "${message.kind}"` };
  }

  /**
   * Snapshot → display params. The payload stores raw values (ISO date key,
   * 'HH:mm' wall clock, whole-VND number); the 'vn' formatting happens here,
   * at send time, so one stored row always renders identically.
   */
  private renderETicket(payload: BookingETicketPayload): RenderedEmail | null {
    try {
      const params: BookingETicketParams = {
        movieTitle: payload.movieTitle,
        cinemaName: payload.cinemaName,
        roomName: payload.roomName,
        seatLabels: payload.seatLabels,
        showtimeDate: formatETicketDate(payload.showtimeDate),
        showtimeStart: payload.showtimeStart,
        totalAmount: formatETicketMoney(payload.totalAmount),
        ticketUrl: this.ticketUrl(payload.ticketId),
        bookingReference: payload.bookingReference,
      };
      const rendered = renderBookingETicket(params, EMAIL_LOCALE);
      return {
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      };
    } catch (error) {
      this.logger.warn(
        `e-ticket render failed for message payload: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      return null;
    }
  }

  /**
   * refund_status snapshot → display params. Same rule as the e-ticket: the
   * payload stores raw values and the 'vn' formatting happens here at send
   * time. The CTA only exists when the booking still has a ticket.
   */
  private renderRefundStatusEmail(
    payload: RefundStatusPayload,
  ): RenderedEmail | null {
    try {
      const rendered = renderRefundStatus(
        {
          outcome: payload.outcome,
          amount: formatETicketMoney(payload.amount),
          reason: payload.reason,
          failureReason: payload.failureReason,
          transactionRef: payload.transactionRef,
          occurredAt: formatRefundOccurredAt(payload.occurredAt),
          ticketUrl: payload.ticketId ? this.ticketUrl(payload.ticketId) : null,
        },
        EMAIL_LOCALE,
      );
      return {
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      };
    } catch (error) {
      this.logger.warn(
        `refund-status render failed for message payload: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      return null;
    }
  }

  /** FE route is `(sub)/tickets/[id]` keyed by ticket.id (TicketDetail). */
  private ticketUrl(ticketId: string): string {
    const base =
      this.configService.get<string>('FE_BASE_URL') ?? 'http://localhost:3000';
    return `${base.replace(/\/+$/, '')}/tickets/${ticketId}`;
  }

  /**
   * Token-guarded write. `count === 0` means this worker no longer owns the
   * row (resolved elsewhere or re-claimed after lease expiry) — reported as
   * `false` so callers never log a phantom outcome.
   */
  private async resolve(
    messageId: string,
    claimToken: string,
    data: Prisma.EmailMessageUpdateManyMutationInput,
  ): Promise<boolean> {
    const result = await this.paymentsRepository.resolveEmailMessage(
      messageId,
      claimToken,
      data,
    );
    if (result.count === 0) {
      this.logger.warn(
        `email resolve lost ownership (row re-claimed or resolved): message=${messageId}`,
      );
      return false;
    }
    return true;
  }

  private fail(messageId: string, claimToken: string, failureReason: string) {
    return this.resolve(messageId, claimToken, {
      status: 'FAILED',
      failureReason,
      completedAt: new Date(),
    });
  }
}
