import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as crypto from 'crypto';
import type { Prisma } from 'src/generated/prisma/client';
import { RedisLockService } from 'src/integrations/redis/redis-lock.service';
import { PaymentsRepository } from '../payments.repository';
import { PaymentGatewayRegistry } from '../gateways/gateway.registry';
import type { GatewayRefundRequest } from '../interfaces/gateway-refund-request.interface';
import { toRefundStatusPayload } from '../utils/refund-status.util';

/** Row shape `getEligibleRefunds` returns: the obligation plus its charge. */
type EligibleRefund = Prisma.RefundGetPayload<{
  include: {
    payment: {
      select: {
        id: true;
        method: true;
        amount: true;
        transactionRef: true;
        providerTransactionId: true;
        vnpTransactionNo: true;
        vnpTransactionDate: true;
        kind: true;
        bookingId: true;
        booking: {
          select: {
            userId: true;
            ticket: { select: { id: true } };
          };
        };
        transfer: { select: { recipientId: true } };
      };
    };
  };
}>;

/**
 * Drains the refund outbox. Every Refund row is a durable obligation; this
 * worker is the only place a provider refund call happens:
 *
 *   pending ──claim──▶ processing ──adapter ok──▶ succeeded
 *                        │  └──adapter refused──▶ failed (terminal)
 *                        └──transport throw──▶ pending (retry, capped)
 *
 * Three database guarantees carry the safety, not memory:
 *
 * - **Claim** (`pending`, or stale-`processing`) is one conditional
 *   `updateMany`: it stamps a fresh `claimToken`, sets
 *   `providerRequestId = refund.id` (the stable provider idempotency key) and
 *   increments `attempts` — all atomically, so a crash between claim and
 *   resolve still burns an attempt and a crash-looping row hits the cap.
 * - **Lease** is `updated_at`: the claim write bumps it, so a worker that
 *   dies mid-call becomes re-claimable after LEASE_MS.
 * - **Fencing** is the token: every resolve is conditional on
 *   `status = 'processing' AND claim_token = <my token>`. A stale worker
 *   whose lease was re-claimed matches 0 rows — `count === 0` is lost
 *   ownership, never a successful write.
 */
@Injectable()
export class RefundDispatchService {
  private readonly logger = new Logger(RefundDispatchService.name);

  /** Claims older than this are presumed dead and may be re-claimed. */
  private static readonly LEASE_MS = 5 * 60 * 1000;
  private static readonly BATCH_SIZE = 25;
  /**
   * Dispatch-attempt cap: `attempts` counts CLAIMS, so this bounds provider
   * calls AND crash recoveries alike. The (MAX+1)-th claim fails the row
   * without calling the provider.
   */
  private static readonly MAX_ATTEMPTS = 10;

  constructor(
    private readonly paymentsRepository: PaymentsRepository,
    private readonly gatewayRegistry: PaymentGatewayRegistry,
    private readonly redisLock: RedisLockService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async dispatchRefunds() {
    await this.redisLock.withLock(
      'cron:payments:refund-dispatch',
      120_000, // 2 minutes TTL
      async () => {
        const staleBefore = new Date(
          Date.now() - RefundDispatchService.LEASE_MS,
        );
        const refunds = await this.paymentsRepository.getEligibleRefunds(
          staleBefore,
          RefundDispatchService.BATCH_SIZE,
        );
        for (const refund of refunds) {
          await this.processOne(refund, staleBefore);
        }
      },
    );
  }

  private async processOne(refund: EligibleRefund, staleBefore: Date) {
    // The token IS the ownership proof for every write below. It is minted
    // per claim, so a re-claim after lease expiry always fences out the
    // previous owner.
    const claimToken = crypto.randomUUID();
    const claim = await this.paymentsRepository.claimRefund(
      refund.id,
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
    if (attempt > RefundDispatchService.MAX_ATTEMPTS) {
      // Crash- or error-looped row: end it terminally WITHOUT another
      // provider call. Still token-guarded — a newer owner may exist.
      const resolved = await this.resolveTerminal(refund, claimToken, {
        status: 'failed',
        failureReason: `refund attempts exhausted (${attempt})`,
      });
      if (resolved) {
        this.logger.error(
          `refund abandoned after ${attempt} claims: refund=${refund.id} payment=${refund.payment.id}`,
        );
      }
      return;
    }

    const payment = refund.payment;
    if (!payment?.transactionRef) {
      // No provider order id means no refund request can ever be built —
      // permanent, retrying cannot invent one.
      await this.fail(
        refund,
        claimToken,
        'payment has no transactionRef to refund',
      );
      return;
    }

    // getGateway, not forMethod: a refund must still execute for a charge
    // opened before the method was switched off — same rule as webhooks.
    const gateway = this.gatewayRegistry.getGateway(payment.method);
    if (!gateway) {
      await this.fail(
        refund,
        claimToken,
        `no adapter configured for method "${payment.method}"`,
      );
      return;
    }

    const request: GatewayRefundRequest = {
      orderId: payment.transactionRef,
      providerTransactionId: payment.providerTransactionId ?? payment.id,
      // Stable across retries, re-claims and restarts: the provider sees one
      // refund no matter how many workers touched the row.
      requestId: refund.id,
      amount: Math.round(Number(refund.amount)),
      description: `PrimeSeat refund ${refund.id}`,
      // Provider-native handles stored on the charge: VNPay's refund API
      // needs the original transaction number + date (and the charge amount
      // picks full vs partial refund type); other gateways ignore this.
      providerRefs: {
        transactionNo: payment.vnpTransactionNo,
        transactionDate: payment.vnpTransactionDate,
        originalAmount: Math.round(Number(payment.amount)),
      },
    };

    try {
      const result = await gateway.refund(request);
      const resolved = await this.resolveTerminal(refund, claimToken, {
        status: result.succeeded ? 'succeeded' : 'failed',
        providerRefundId: result.providerRefundId,
        failureReason: result.failureReason,
      });
      if (!resolved) return; // lease was re-claimed mid-call; newer owner wins
      if (result.succeeded) {
        this.logger.log(
          `refund settled: refund=${refund.id} payment=${payment.id} providerRefund=${result.providerRefundId ?? '-'}`,
        );
      } else {
        this.logger.warn(
          `refund refused by provider: refund=${refund.id} payment=${payment.id} reason=${result.failureReason ?? 'unknown'}`,
        );
      }
    } catch (error) {
      // Transport/unknown outcome: the provider MAY have executed the refund.
      // Requeue with the same requestId — the adapter's idempotency contract
      // (and the provider's, where it honours requestId) collapses the retry
      // into the same refund. The attempt was already counted at claim time,
      // so crashes and errors share one cap.
      const message = error instanceof Error ? error.message : 'unknown error';
      const resolved = await this.resolve(refund.id, claimToken, {
        status: 'pending',
        failureReason: message,
      });
      if (!resolved) return; // newer owner already re-queued/claimed it
      this.logger.warn(
        `refund attempt failed, requeued: refund=${refund.id} attempt=${attempt} error=${message}`,
      );
    }
  }

  /**
   * Token-guarded write. `count === 0` means this worker no longer owns the
   * row (resolved elsewhere or re-claimed after lease expiry) — reported as
   * `false` so callers never log a phantom outcome.
   */
  private async resolve(
    refundId: string,
    claimToken: string,
    data: Prisma.RefundUpdateManyMutationInput,
  ): Promise<boolean> {
    const result = await this.paymentsRepository.resolveRefund(
      refundId,
      claimToken,
      data,
    );
    if (result.count === 0) {
      this.logger.warn(
        `refund resolve lost ownership (row re-claimed or resolved): refund=${refundId}`,
      );
      return false;
    }
    return true;
  }

  /**
   * Terminal outcome (`succeeded`/`failed`): the refund flip and its
   * `refund_status` EmailMessage commit in ONE transaction — the mail
   * obligation exists iff the state change did, and a lost claim writes
   * neither. Requeues (`pending`) stay on plain `resolve`: no mail is owed
   * until the outcome is known.
   */
  private async resolveTerminal(
    refund: EligibleRefund,
    claimToken: string,
    outcome: {
      status: 'succeeded' | 'failed';
      providerRefundId?: string | null;
      failureReason?: string | null;
    },
  ): Promise<boolean> {
    const payment = refund.payment;
    const now = new Date();
    return this.paymentsRepository.withTransaction(async (client) => {
      const result = await this.paymentsRepository.resolveRefund(
        refund.id,
        claimToken,
        {
          status: outcome.status,
          providerRefundId: outcome.providerRefundId ?? null,
          failureReason: outcome.failureReason ?? null,
          completedAt: now,
        },
        client,
      );
      if (result.count === 0) {
        this.logger.warn(
          `refund resolve lost ownership (row re-claimed or resolved): refund=${refund.id}`,
        );
        return false;
      }
      // The payer, not the booking owner: a `transfer` charge was paid by
      // the deal's recipient, so the refund mail goes to them.
      const recipientId =
        payment.kind === 'transfer'
          ? (payment.transfer?.recipientId ?? payment.booking.userId)
          : payment.booking.userId;
      await this.paymentsRepository.createEmailMessage(
        {
          userId: recipientId,
          bookingId: payment.bookingId,
          kind: 'refund_status',
          payload: toRefundStatusPayload(refund, outcome, now),
        },
        client,
      );
      return true;
    });
  }

  private fail(
    refund: EligibleRefund,
    claimToken: string,
    failureReason: string,
  ) {
    return this.resolveTerminal(refund, claimToken, {
      status: 'failed',
      failureReason,
    });
  }
}
