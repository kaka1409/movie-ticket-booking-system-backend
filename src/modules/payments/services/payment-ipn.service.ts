import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import type {
  BookingStatus,
  PaymentFailReason,
  PaymentMethod,
  PaymentStatus,
  Prisma,
} from 'src/generated/prisma/client';
import { PaymentsRepository } from '../payments.repository';
import { PaymentGatewayRegistry } from '../gateways/gateway.registry';
import { GatewayNotConfiguredError } from '../errors/gateway-not-configured.error';
import { GatewaySignatureError } from '../errors/gateway-signature.error';
import type { GatewayIpn } from '../interfaces/gateway-ipn.interface';
import type { GatewayStatus } from '../interfaces/gateway-status.interface';
import type { PaymentGateway } from '../interfaces/payment-gateway.interface';
import type { PaymentOutcome } from '../interfaces/payment-outcome.interface';
import type { PaymentSettlement } from '../types/payment-settlement.type';
import { toBookingETicketPayload } from '../utils/booking-eticket.util';
import { readVnpayCreateDate } from '../utils/vnpay-time.util';
import { SimulatedGateway } from '../gateways/simulated.gateway';
import type { SimulatedOutcome } from '../types/simulated-outcome.type';
import { TicketsService } from '../../tickets/services/tickets.service';
import { NotificationsService } from '../../notifications/notifications.service';
import type { DeliveredNotice } from '../../notifications/interfaces/delivered-notice.interface';

/** The attempt plus everything settling needs (order owner/status, the deal). */
type PaymentWithContext = Prisma.PaymentGetPayload<{
  include: {
    booking: { select: { id: true; userId: true; status: true } };
    transfer: {
      select: {
        id: true;
        ticketId: true;
        senderId: true;
        recipientId: true;
        status: true;
      };
    };
  };
}>;

/** What a confirmed charge needs, whatever told us about it (IPN or a poll). */
interface CaptureInput {
  providerTransactionId: string;
  amount: number;
  paidAt: Date | null;
  raw: Record<string, unknown>;
  /**
   * Provider-native refund handles from the webhook (VNPay populates this;
   * other gateways leave it unset). Persisted verbatim for the refund API.
   */
  refundHandles?: {
    transactionNo: string | null;
    transactionDate: string | null;
  };
}

interface DeclineInput {
  providerTransactionId: string;
  reason: PaymentFailReason;
  raw: Record<string, unknown>;
}

/**
 * The outcome of one settle attempt, still inside the transaction. `transferId`
 * / `ticketId` are the two handles a caller may need after commit, and
 * `notices` are the rows written by the same transaction — pushed only once the
 * transaction has committed, so a rollback can never leave a phantom receipt.
 */
interface CaptureResult {
  settlement: PaymentSettlement;
  refundId: string | null;
  ticketId: string | null;
  notices: DeliveredNotice[];
  /**
   * The deal settled but the sender's refund target could not be proven
   * (ambiguous legacy settlement identity). The transaction still commits —
   * the money DID move — and the caller surfaces an operational error after
   * commit instead of refunding an arbitrary payment.
   */
  unresolvedIdentity?: boolean;
}

/**
 * The money side of a payment, entered from two doors: the provider webhook
 * and a reconciliation poll. Both land on the same capture → settle → deliver
 * transaction, so a demo payment and a real one take the exact same path.
 *
 * Which "deliver" runs depends on `payment.kind`: a `booking` charge mints the
 * ticket, a `transfer` charge hands the existing ticket to the recipient and
 * opens the sender's refund.
 */
@Injectable()
export class PaymentIpnService {
  private readonly logger = new Logger(PaymentIpnService.name);

  constructor(
    private readonly paymentsRepository: PaymentsRepository,
    private readonly gatewayRegistry: PaymentGatewayRegistry,
    private readonly simulatedGateway: SimulatedGateway,
    private readonly ticketsService: TicketsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Provider entry point. Nothing is written before the signature is checked,
   * and the order id (ours, echoed back) is the only key we trust.
   */
  async handleIpn(
    providerId: string,
    payload: unknown,
  ): Promise<PaymentOutcome> {
    const gateway = this.resolveProvider(providerId);
    const ipn = this.verify(gateway, payload);

    const payment = await this.paymentsRepository.getPaymentByTransactionRef(
      ipn.orderId,
    );
    if (!payment) {
      this.logger.warn(
        `webhook for an unknown order: provider=${providerId} order=${ipn.orderId}`,
      );
      throw new NotFoundException('Unknown payment order');
    }

    this.assertAmount(payment.amount, ipn.amount, ipn.orderId);

    // Intermediate state (authorised, waiting for the user) or a code this
    // adapter does not know: ack and write nothing. Marking it failed could
    // record a decline for money the provider has already taken.
    if (ipn.outcome === 'pending') {
      this.logger.log(
        `webhook acknowledged without a decision: provider=${providerId} order=${ipn.orderId}`,
      );
      return this.currentOutcome(payment);
    }

    return ipn.outcome === 'success'
      ? this.captureCharge(payment, {
          providerTransactionId: ipn.providerTransactionId,
          amount: ipn.amount,
          paidAt: ipn.occurredAt,
          raw: ipn.raw,
          refundHandles: ipn.refundHandles,
        })
      : this.declineCharge(payment, {
          providerTransactionId: ipn.providerTransactionId,
          reason: ipn.failReason ?? 'gateway_error',
          raw: ipn.raw,
        });
  }

  /**
   * Demo-only: the app plays the provider. It mints a *signed* payload and
   * feeds it through the handler above, so the demo exercises the production
   * webhook path instead of a shortcut beside it.
   */
  async simulate(
    userId: string,
    bookingId: string,
    outcome: SimulatedOutcome,
  ): Promise<PaymentOutcome> {
    this.assertSimulated();

    const booking = await this.paymentsRepository.getBookingForOwner(
      bookingId,
      userId,
    );
    if (!booking) throw new NotFoundException('Booking not found');

    const live = await this.paymentsRepository.getLiveBookingIntent(
      bookingId,
      new Date(),
    );
    // A settled or closed attempt has nothing to simulate: the user has to
    // open a fresh intent (or the page has to show the real outcome).
    if (!live?.transactionRef) {
      throw this.nothingToSettle();
    }

    return this.playProvider(
      live,
      outcome,
      `PrimeSeat booking ${live.transactionRef}`,
    );
  }

  /** Demo-only twin of `simulate` for a transfer charge. */
  async simulateTransfer(
    userId: string,
    transferId: string,
    outcome: SimulatedOutcome,
  ): Promise<PaymentOutcome> {
    this.assertSimulated();

    const transfer = await this.paymentsRepository.getTransferForRecipient(
      transferId,
      userId,
    );
    if (!transfer) throw new NotFoundException('Transfer not found');

    const live = await this.paymentsRepository.getLiveTransferIntent(
      transferId,
      new Date(),
    );
    if (!live?.transactionRef) {
      throw this.nothingToSettle();
    }

    return this.playProvider(
      live,
      outcome,
      `PrimeSeat transfer ${live.transactionRef}`,
    );
  }

  /**
   * Reconciliation for a client that never saw the webhook (lost callback,
   * restart, provider retry storm). The provider API answer is trusted the
   * same way a signed body is, because the call is authenticated outbound.
   */
  async sync(userId: string, bookingId: string): Promise<PaymentOutcome> {
    const booking = await this.paymentsRepository.getBookingForOwner(
      bookingId,
      userId,
    );
    if (!booking) throw new NotFoundException('Booking not found');

    const latest =
      await this.paymentsRepository.getLatestBookingPayment(bookingId);
    if (!latest) throw new NotFoundException('No payment attempt found');

    return this.reconcile(latest);
  }

  /** Reconciliation twin of `sync` for a transfer charge. */
  async syncTransfer(
    userId: string,
    transferId: string,
  ): Promise<PaymentOutcome> {
    const transfer = await this.paymentsRepository.getTransferForRecipient(
      transferId,
      userId,
    );
    if (!transfer) throw new NotFoundException('Transfer not found');

    const latest =
      await this.paymentsRepository.getLatestTransferPayment(transferId);
    if (!latest) throw new NotFoundException('No payment attempt found');

    return this.reconcile(latest);
  }

  /**
   * Shared poll path. Only an attempt that is still moving and has never seen a
   * webhook is worth asking about; everything else answers from our own rows.
   */
  private async reconcile(latest: {
    id: string;
    bookingId: string;
    transferId: string | null;
    status: PaymentStatus;
    method: PaymentMethod;
    transactionRef: string | null;
    amount: unknown;
    ipnReceivedAt: Date | null;
  }): Promise<PaymentOutcome> {
    const orderId = latest.transactionRef;
    const canStillMove =
      orderId !== null &&
      latest.ipnReceivedAt === null &&
      (latest.status === 'pending' || latest.status === 'expired');
    if (!canStillMove || !orderId) return this.currentOutcome(latest);

    const gateway = this.gatewayRegistry.getGateway(latest.method);
    if (!gateway) return this.currentOutcome(latest);

    const status = await gateway.queryStatus(orderId);
    // The demo provider has no hosted state: it only moves on an IPN.
    if (!status) return this.currentOutcome(latest);

    if (status.amount !== null) {
      this.assertAmount(latest.amount, status.amount, orderId);
    }

    const payment =
      await this.paymentsRepository.getPaymentByTransactionRef(orderId);
    if (!payment) return this.currentOutcome(latest);

    return this.applyStatus(payment, status);
  }

  private applyStatus(
    payment: PaymentWithContext,
    status: GatewayStatus,
  ): Promise<PaymentOutcome> {
    return status.succeeded
      ? this.captureCharge(payment, {
          providerTransactionId:
            status.providerTransactionId ?? `POLL-${payment.id}`,
          amount: status.amount ?? Math.round(Number(payment.amount)),
          paidAt: null,
          raw: { source: 'queryStatus', ...status },
        })
      : this.declineCharge(payment, {
          providerTransactionId: status.providerTransactionId ?? payment.id,
          reason: status.failReason ?? 'gateway_error',
          raw: { source: 'queryStatus', ...status },
        });
  }

  /**
   * Money in. Capture and deliver share one transaction: a `success` attempt is
   * never left without a decision, so no later reader has to guess whether the
   * charge paid for the order or has to be refunded.
   */
  private captureCharge(
    payment: PaymentWithContext,
    input: CaptureInput,
  ): Promise<PaymentOutcome> {
    const now = new Date();

    return payment.kind === 'transfer'
      ? this.captureTransferCharge(payment, input, now)
      : this.captureBookingCharge(payment, input, now);
  }

  /** Booking flavour: capture → `pending → paid` → mint the ticket. */
  private async captureBookingCharge(
    payment: PaymentWithContext,
    input: CaptureInput,
    now: Date,
  ): Promise<PaymentOutcome> {
    const result = await this.paymentsRepository.withTransaction(
      async (client) => {
        const captured = await this.paymentsRepository.capturePayment(
          payment.id,
          {
            status: 'success',
            reason: null,
            providerTransactionId: input.providerTransactionId,
            paidAt: input.paidAt ?? now,
            ipnReceivedAt: now,
            rawIpn: input.raw as Prisma.InputJsonValue,
            ...this.vnpayCaptureFields(payment, input),
          },
          client,
        );
        // Another delivery of the same webhook already decided this attempt:
        // ack it, never settle twice.
        if (captured.count === 0) return noChange();

        const settled = await this.paymentsRepository.settlePendingBooking(
          payment.bookingId,
          payment.id,
          now,
          client,
        );
        if (settled.count === 1) {
          const ticket = await this.ticketsService.issueTicketForPaidBooking(
            payment.bookingId,
            payment.booking.userId,
            client,
          );
          // Written inside the settle transaction: a crash between commit and the
          // push cannot lose the receipt, because the row is committed with the
          // money. The push below is best-effort; the inbox re-read covers it.
          const notice =
            await this.notificationsService.notifyPaymentSuccessWithin(client, {
              userId: payment.booking.userId,
              ticketId: ticket.id,
            });
          // The e-ticket email is an outbox row in the SAME transaction: it
          // exists iff the booking actually settled — a replayed capture or
          // a late duplicate that loses `settled.count === 0` never reaches
          // this branch, so it can never enqueue a second e-ticket.
          const eticketSource =
            await this.paymentsRepository.getBookingEticketSource(
              payment.bookingId,
              client,
            );
          if (eticketSource) {
            await this.paymentsRepository.createEmailMessage(
              {
                userId: payment.booking.userId,
                bookingId: payment.bookingId,
                kind: 'booking_eticket',
                payload: toBookingETicketPayload(
                  eticketSource,
                  ticket.id,
                  payment.transactionRef ?? payment.bookingId,
                ),
              },
              client,
            );
          }
          return {
            settlement: 'settled' as const,
            refundId: null,
            ticketId: ticket.id,
            notices: [notice],
          };
        }

        // The money arrived but the order can no longer be honoured: a twin
        // attempt paid it first, or the payment window closed meanwhile. Refund
        // in the same transaction that captured the charge — the row is the
        // outbox the refund worker drains.
        const booking = await this.paymentsRepository.getBookingStatus(
          payment.bookingId,
          client,
        );
        const duplicate = booking?.status === 'paid';
        const refund = await this.paymentsRepository.createRefund(
          {
            paymentId: payment.id,
            amount: Number(payment.amount),
            status: 'pending',
            reason: duplicate ? 'duplicate_payment' : 'payment_after_expiry',
          },
          client,
        );

        return {
          settlement: duplicate
            ? ('duplicate_charge' as const)
            : ('late_success' as const),
          refundId: refund.id,
          ticketId: null,
          notices: [],
        };
      },
    );

    if (result.settlement === 'settled' && result.ticketId) {
      this.logger.log(
        `payment settled: payment=${payment.id} booking=${payment.bookingId} amount=${input.amount} ref=${payment.transactionRef ?? '-'}`,
      );
      // After commit: the rows are already durable, this only pushes them.
      this.notificationsService.publishDelivered(result.notices);
    } else if (
      result.settlement === 'late_success' ||
      result.settlement === 'duplicate_charge'
    ) {
      this.logger.warn(
        `payment captured after the order closed: payment=${payment.id} booking=${payment.bookingId} reason=${result.settlement} refund=${result.refundId ?? '-'}`,
      );
    }

    return {
      settlement: result.settlement,
      paymentId: payment.id,
      refundId: result.refundId,
      ticketId: result.ticketId,
      transferId: null,
      bookingStatus: await this.readBookingStatus(payment),
    };
  }

  /**
   * Transfer flavour: capture → claim the deal → hand the ticket over → open
   * the sender's refund. All four steps share one transaction, because a
   * recipient who paid for a ticket that never moved (or a sender who is never
   * refunded) is a money leak, not a UI bug.
   */
  private async captureTransferCharge(
    payment: PaymentWithContext,
    input: CaptureInput,
    now: Date,
  ): Promise<PaymentOutcome> {
    const transfer = payment.transfer;

    const result = await this.paymentsRepository.withTransaction(
      async (client) => {
        const captured = await this.paymentsRepository.capturePayment(
          payment.id,
          {
            status: 'success',
            reason: null,
            providerTransactionId: input.providerTransactionId,
            paidAt: input.paidAt ?? now,
            ipnReceivedAt: now,
            rawIpn: input.raw as Prisma.InputJsonValue,
            ...this.vnpayCaptureFields(payment, input),
          },
          client,
        );
        if (captured.count === 0) return noChange();

        // Claim the deal: only a still-`awaiting_payment` transfer can be settled,
        // so a twin charge and a concurrent expiry both lose here.
        const claimed = transfer
          ? await this.paymentsRepository.claimTransferSettlement(
              transfer.id,
              payment.id,
              client,
            )
          : ({ count: 0 } as const);

        if (claimed.count === 1 && transfer) {
          const handedOver = await this.ticketsService.moveTicketOwnership(
            transfer.ticketId,
            transfer.senderId,
            transfer.recipientId,
            client,
          );
          if (handedOver) {
            // Both receipts belong to the same transaction as the hand-over: the
            // sender lost the ticket, the recipient's money left.
            const notices =
              await this.notificationsService.notifyTransferSettledWithin(
                client,
                {
                  senderId: transfer.senderId,
                  recipientId: transfer.recipientId,
                  ticketId: transfer.ticketId,
                },
              );
            const originalRefund = await this.refundOriginalOrder(
              payment,
              transfer.id,
              client,
            );
            return {
              settlement: 'transfer_settled' as const,
              refundId: originalRefund.refundId,
              unresolvedIdentity: originalRefund.unresolved,
              ticketId: transfer.ticketId,
              notices,
            };
          }
          // Defensive: the deal was claimable but the ticket could no longer
          // change hands. Never leave it `accepted` — nobody owns anything.
          await this.paymentsRepository.expireAcceptedTransfer(
            transfer.id,
            client,
          );
          return {
            settlement: 'transfer_expired' as const,
            refundId: await this.refundRecipient(
              payment,
              'payment_after_expiry',
              client,
            ),
            ticketId: null,
            notices: [],
          };
        }

        // Nobody was waiting for this money: the offer closed (expired /
        // declined / cancelled) or another charge already settled it.
        const current = transfer
          ? await this.paymentsRepository.getTransferStatus(transfer.id, client)
          : null;
        const duplicate = current?.status === 'accepted';
        return {
          settlement: duplicate
            ? ('duplicate_charge' as const)
            : ('transfer_expired' as const),
          refundId: await this.refundRecipient(
            payment,
            duplicate ? 'duplicate_payment' : 'payment_after_expiry',
            client,
          ),
          ticketId: null,
          notices: [],
        };
      },
    );

    if (result.settlement === 'transfer_settled' && transfer) {
      this.logger.log(
        `transfer settled: payment=${payment.id} transfer=${transfer.id} ticket=${transfer.ticketId} amount=${input.amount} refund=${result.refundId ?? '-'}`,
      );
      // After commit: the receipts are durable, this only pushes them.
      this.notificationsService.publishDelivered(result.notices);
      if (result.unresolvedIdentity) {
        // The charge settled and the ticket moved, but WHICH original payment
        // to refund is unprovable — creating a refund against an arbitrary
        // candidate could pay the wrong rail. The row stays for operators;
        // the webhook answers 5xx once, and the provider's retry lands on
        // `no_change` because the capture already committed.
        throw new AppException({
          code: ERROR_CODES.SETTLEMENT_IDENTITY_UNRESOLVED,
          message:
            'Transfer settled but the original settlement payment cannot be determined; manual reconciliation required',
          status: HttpStatus.INTERNAL_SERVER_ERROR,
        });
      }
    } else if (
      result.settlement === 'transfer_expired' ||
      result.settlement === 'duplicate_charge'
    ) {
      this.logger.warn(
        `transfer charge captured after the deal closed: payment=${payment.id} transfer=${transfer?.id ?? '-'} reason=${result.settlement} refund=${result.refundId ?? '-'}`,
      );
    }

    return {
      settlement: result.settlement,
      paymentId: payment.id,
      refundId: result.refundId,
      ticketId: result.ticketId,
      transferId: transfer?.id ?? null,
      bookingStatus: await this.readBookingStatus(payment),
    };
  }

  /**
   * The platform must never hold two payments for one ticket: once the
   * recipient's charge is captured, the sender is refunded in full on the
   * charge THEY paid. Same transaction, so the debt is recorded exactly once.
   *
   * Who the sender is decides the rail: the booking payer gets the booking
   * settlement charge back; a re-seller (chains are legal — a settled deal
   * leaves the ticket `active`) gets THEIR transfer settlement charge back.
   * Resolving to the original booking payment on every hop would refund the
   * first buyer twice and leave every later sender unpaid.
   *
   * `unresolved` means the settlement payment cannot be identified — either
   * several successful charges with no explicit settler, no acquisition deal
   * on record for a non-buyer sender, or (through manual DB surgery) no
   * successful charge at all. NO refund row is created — picking an arbitrary
   * payment could pay the wrong rail — the obligation is persisted as a
   * reconciliation record in THIS transaction, and the caller surfaces the
   * operational error after commit.
   */
  private async refundOriginalOrder(
    payment: PaymentWithContext,
    transferId: string,
    client: Prisma.TransactionClient,
  ): Promise<{ refundId: string | null; unresolved: boolean }> {
    const transfer = payment.transfer;
    // Acquisition first, exactly like `TicketRefundService.refundTicket`:
    // whoever the sender is, the charge they paid MOST RECENTLY for this
    // ticket is the refund rail — a buyer who re-acquired through a transfer
    // paid a transfer charge last, not the booking charge.
    const acquisition = transfer
      ? await this.paymentsRepository.getTicketAcquisitionTransfer(
          transfer.ticketId,
          transfer.senderId,
          client,
        )
      : null;
    const senderIsBuyer =
      !!transfer && transfer.senderId === payment.booking.userId;

    // The settlement identity, not "latest successful": a late duplicate
    // charge is successful too, and refunding it would pay the wrong rail.
    const lookup = acquisition
      ? await this.paymentsRepository.getTransferSettlementPaymentRow(
          acquisition.id,
          acquisition.settledPaymentId,
          client,
        )
      : senderIsBuyer
        ? await this.paymentsRepository.getBookingSettlementPaymentRow(
            payment.bookingId,
            client,
          )
        : ({ resolved: false } as const);
    if (!lookup.resolved) {
      // No Refund row — picking an arbitrary payment could pay the wrong
      // rail. Instead the obligation is persisted as a reconciliation record
      // in THIS transaction, so the debt is durable audit, not a log line.
      // `transferId` is unique: a replayed settlement cannot duplicate it.
      const reason =
        transfer && !senderIsBuyer && !acquisition
          ? 'sender_settlement_unresolved'
          : 'ambiguous_settlement_identity';
      this.logger.error(
        `transfer settled with unresolvable sender settlement identity: transfer=${transferId} booking=${payment.bookingId} reason=${reason}`,
      );
      await this.paymentsRepository.createSettlementReconciliation(
        {
          transferId,
          bookingId: payment.bookingId,
          paymentId: payment.id,
          reason,
          status: 'pending',
        },
        client,
      );
      return { refundId: null, unresolved: true };
    }
    const original = lookup.payment;
    if (!original) {
      // Identity resolved to "no successful settlement payment exists" —
      // only reachable through manual DB surgery (a ticket exists only for
      // a paid booking), but the sender is still owed money nobody recorded.
      // Same durable obligation as the ambiguous case, distinct reason so
      // operators know the data itself is inconsistent, not just unproven.
      this.logger.error(
        `transfer settled without a booking payment to refund: transfer=${transferId} booking=${payment.bookingId}`,
      );
      await this.paymentsRepository.createSettlementReconciliation(
        {
          transferId,
          bookingId: payment.bookingId,
          paymentId: payment.id,
          reason: 'settlement_payment_missing',
          status: 'pending',
        },
        client,
      );
      return { refundId: null, unresolved: true };
    }

    const refund = await this.paymentsRepository.createRefund(
      {
        paymentId: original.id,
        amount: Number(payment.amount),
        status: 'pending',
        reason: 'transfer_settlement',
      },
      client,
    );
    return { refundId: refund.id, unresolved: false };
  }

  private async refundRecipient(
    payment: PaymentWithContext,
    reason: 'payment_after_expiry' | 'duplicate_payment',
    client: Prisma.TransactionClient,
  ): Promise<string> {
    const refund = await this.paymentsRepository.createRefund(
      {
        paymentId: payment.id,
        amount: Number(payment.amount),
        status: 'pending',
        reason,
      },
      client,
    );
    return refund.id;
  }

  /**
   * VNPay refund handles (`vnp_transaction_no`/`vnp_transaction_date`),
   * written only for `method = 'vnpay'` — every other gateway leaves the
   * columns untouched rather than overwriting them with null. The refund API
   * requires BOTH the gateway transaction number and the transaction
   * datetime, and neither is derivable after the fact.
   *
   * `vnpTransactionDate` prefers the `vnp_CreateDate` recovered from the
   * stored pay URL: the refund/querydr docs define the transaction date as
   * the pay request's create date, and the persisted URL holds the exact
   * value we signed. The IPN's `vnp_PayDate` (when the customer actually
   * paid) is the fallback for rows whose URL is unreadable.
   */
  private vnpayCaptureFields(
    payment: PaymentWithContext,
    input: CaptureInput,
  ): Prisma.PaymentUpdateManyMutationInput {
    if (payment.method !== 'vnpay' || !input.refundHandles) return {};
    const transactionNo = input.refundHandles.transactionNo;
    const transactionDate =
      readVnpayCreateDate(payment.payUrl) ??
      input.refundHandles.transactionDate;
    return {
      ...(transactionNo ? { vnpTransactionNo: transactionNo } : {}),
      ...(transactionDate ? { vnpTransactionDate: transactionDate } : {}),
    };
  }

  /** Money refused. Only a still-live attempt is allowed to turn `failed`. */
  private async declineCharge(
    payment: PaymentWithContext,
    input: DeclineInput,
  ): Promise<PaymentOutcome> {
    const notice = await this.paymentsRepository.withTransaction(
      async (client) => {
        const claimed = await this.paymentsRepository.claimPendingPayment(
          payment.id,
          {
            status: 'failed',
            reason: input.reason,
            providerTransactionId: input.providerTransactionId,
            ipnReceivedAt: new Date(),
            rawIpn: input.raw as Prisma.InputJsonValue,
          },
          client,
        );
        // Closed meanwhile (swept, or a twin attempt won): the decline is late and
        // changes nothing.
        if (claimed.count === 0) return null;

        // The payer, not the order owner: a transfer charge's `booking_id` points
        // at the ticket's ORIGINAL order, whose user is the sender.
        return this.notificationsService.notifyPaymentFailedWithin(client, {
          userId: payment.transfer?.recipientId ?? payment.booking.userId,
          bookingId: payment.bookingId,
        });
      },
    );

    // The attempt kept the outcome that was recorded earlier; telling the payer
    // about a decline that never happened would be a lie.
    if (!notice) {
      return {
        settlement: 'no_change',
        paymentId: payment.id,
        refundId: null,
        ticketId: null,
        transferId: payment.transferId,
        bookingStatus: await this.readBookingStatus(payment),
      };
    }

    this.logger.warn(
      `payment declined: payment=${payment.id} booking=${payment.bookingId} kind=${payment.kind} reason=${input.reason}`,
    );
    this.notificationsService.publishDelivered([notice]);

    return {
      settlement: 'declined',
      paymentId: payment.id,
      refundId: null,
      ticketId: null,
      transferId: payment.transferId,
      bookingStatus: await this.readBookingStatus(payment),
    };
  }

  /** Read-only answer for a reconcile that has nothing to apply. */
  private async currentOutcome(payment: {
    id: string;
    bookingId: string;
    transferId: string | null;
    status: PaymentStatus;
    method: PaymentMethod;
  }): Promise<PaymentOutcome> {
    const [booking, ticket] = await Promise.all([
      this.paymentsRepository.getBookingStatus(payment.bookingId),
      this.paymentsRepository.getTicketByBookingId(payment.bookingId),
    ]);

    return {
      settlement: 'no_change',
      paymentId: payment.id,
      refundId: null,
      ticketId: ticket?.id ?? null,
      transferId: payment.transferId,
      bookingStatus: booking?.status ?? 'expired',
    };
  }

  private async readBookingStatus(
    payment: PaymentWithContext,
  ): Promise<BookingStatus> {
    const booking = await this.paymentsRepository.getBookingStatus(
      payment.bookingId,
    );
    return booking?.status ?? payment.booking.status;
  }

  /** Demo guard + signed-payload replay shared by both `simulate` routes. */
  private async playProvider(
    live: {
      transactionRef: string | null;
      providerRequestId: string | null;
      amount: unknown;
    },
    outcome: SimulatedOutcome,
    orderInfo: string,
  ): Promise<PaymentOutcome> {
    const payload = this.simulatedGateway.buildIpnPayload({
      orderId: live.transactionRef as string,
      requestId: live.providerRequestId ?? crypto.randomUUID(),
      amount: Math.round(Number(live.amount)),
      outcome,
      orderInfo,
    });

    return this.handleIpn(this.simulatedGateway.provider, payload);
  }

  private nothingToSettle(): AppException {
    return new AppException({
      code: ERROR_CODES.INVALID_STATE,
      message: 'No open payment intent to settle',
      status: HttpStatus.CONFLICT,
    });
  }

  /** The demo adapter is the only one that can be impersonated. */
  private assertSimulated(): void {
    if (this.gatewayRegistry.isSimulated) return;
    throw new AppException({
      code: ERROR_CODES.FORBIDDEN,
      message: 'Payment simulation is only available in demo mode',
      status: HttpStatus.FORBIDDEN,
    });
  }

  private resolveProvider(providerId: string): PaymentGateway {
    try {
      return this.gatewayRegistry.forProvider(providerId);
    } catch (error) {
      if (error instanceof GatewayNotConfiguredError) {
        this.logger.warn(`webhook from an unknown provider: ${providerId}`);
        throw new NotFoundException('Unknown payment provider');
      }
      throw error;
    }
  }

  private verify(gateway: PaymentGateway, payload: unknown): GatewayIpn {
    try {
      return gateway.verifyIpn(payload);
    } catch (error) {
      if (error instanceof GatewaySignatureError) {
        this.logger.warn(
          `rejected webhook: provider=${gateway.provider} reason=${error.message}`,
        );
        throw new AppException({
          code: ERROR_CODES.INVALID_SIGNATURE,
          message: 'Payment webhook signature is invalid',
          status: HttpStatus.BAD_REQUEST,
        });
      }
      throw error;
    }
  }

  /** A signed payload for the wrong amount is a bug or an attack — never settle. */
  private assertAmount(expected: unknown, received: number, orderId: string) {
    if (Math.round(Number(expected)) === received) return;

    this.logger.error(
      `amount mismatch: order=${orderId} expected=${String(expected)} reported=${received}`,
    );
    throw new AppException({
      code: ERROR_CODES.PAYMENT_AMOUNT_MISMATCH,
      message: 'Payment amount does not match the order',
      status: HttpStatus.BAD_REQUEST,
    });
  }
}

/** Replay / already-decided attempt: nothing to do, nothing to refund. */
function noChange(): CaptureResult {
  return {
    settlement: 'no_change',
    refundId: null,
    ticketId: null,
    notices: [],
  };
}
