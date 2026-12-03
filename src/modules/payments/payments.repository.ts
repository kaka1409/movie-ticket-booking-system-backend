import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import {
  EmailMessageStatus,
  type PaymentMethod,
  type Prisma,
} from 'src/generated/prisma/client';
import type { DatabaseClient } from 'src/common/types/database-client.type';
import { resolveSettlementIdentity } from 'src/common/utils/settlement-identity.util';
import { ADMIN_REFUND_INCLUDE } from './mappers/admin-refund.mapper';
import { ADMIN_RECONCILIATION_INCLUDE } from './mappers/admin-reconciliation.mapper';

@Injectable()
export class PaymentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Service-owned transaction boundary: the callback gets a client to pass down. */
  withTransaction<T>(
    fn: (client: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  /** Catalog rows in display order — the wire shape is shaped by the service. */
  getPaymentMethodOptions(client: DatabaseClient = this.prisma) {
    return client.paymentMethodOption.findMany({
      orderBy: { sortOrder: 'asc' },
    });
  }

  getPaymentMethodOptionById(id: string) {
    return this.prisma.paymentMethodOption.findUnique({
      where: { id: id as PaymentMethod },
    });
  }

  updatePaymentMethodOptionById(
    id: string,
    data: Prisma.PaymentMethodOptionUpdateInput,
  ) {
    return this.prisma.paymentMethodOption.update({
      where: { id: id as PaymentMethod },
      data,
    });
  }

  getBookingById(id: string, client: DatabaseClient = this.prisma) {
    return client.booking.findUnique({
      where: { id },
      include: { showtime: { select: { date: true, startTime: true } } },
    });
  }

  /** Owner-or-404 read: a foreign booking is indistinguishable from a missing one. */
  getBookingForOwner(
    id: string,
    userId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.booking.findFirst({
      where: { id, userId },
      include: { showtime: { select: { date: true, startTime: true } } },
    });
  }

  /**
   * The window is decided in SQL: a booking that has just been paid or swept no
   * longer matches, so intent creation can never resurrect a closed order.
   */
  getPayableBooking(
    id: string,
    userId: string,
    now: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.booking.findFirst({
      where: {
        id,
        userId,
        status: 'pending',
        expiresAt: { gt: now },
      },
      select: { id: true, totalPrice: true, expiresAt: true },
    });
  }

  /**
   * An intent is a pending row that already carries a provider order id and
   * whose own deadline has not passed — the only state worth re-showing the
   * user. `method` omitted = any method (the read path).
   */
  getLiveBookingIntent(
    bookingId: string,
    now: Date,
    method?: PaymentMethod,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.findFirst({
      where: {
        bookingId,
        kind: 'booking',
        status: 'pending',
        transactionRef: { not: null },
        expiresAt: { gt: now },
        ...(method ? { method } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Newest attempt of any outcome: what the QR page renders when nothing is live. */
  getLatestBookingPayment(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.findFirst({
      where: { bookingId, kind: 'booking' },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Close the attempts that will never be paid. Conditional on `pending`, so an
   * attempt settled between the read and this write is left alone.
   *
   * Scoped to `kind = 'booking'`: a transfer charge hangs off the same booking
   * (the ticket's original order) and its own window — sweeping it here would
   * silently kill a live transfer payment.
   */
  expirePendingPaymentsForBooking(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.updateMany({
      where: { bookingId, kind: 'booking', status: 'pending' },
      data: { status: 'expired', reason: null },
    });
  }

  expirePaymentIfPending(id: string, client: DatabaseClient = this.prisma) {
    return client.payment.updateMany({
      where: { id, status: 'pending' },
      data: { status: 'expired' },
    });
  }

  /** Write the provider handle onto the attempt that created it, if still open. */
  attachGatewayIntent(
    id: string,
    data: Prisma.PaymentUpdateManyMutationInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.updateMany({
      where: { id, status: 'pending' },
      data,
    });
  }

  /**
   * Same row, but with the fields a refund has to point at.
   *
   * Settlement identity first: `booking.settledPaymentId` was written by the
   * same conditional update that flipped the booking to `paid`, so it names
   * the charge that actually settled — never a late duplicate that only
   * looks newer by `createdAt`. Rows predating the column resolve only when
   * exactly ONE successful charge exists (provably the settler); with several
   * successes the winner is unknowable and the lookup reports `resolved:
   * false` — callers must fail closed, never guess by timestamp.
   */
  async getBookingSettlementPaymentRow(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    const booking = await client.booking.findUnique({
      where: { id: bookingId },
      select: { settledPaymentId: true },
    });
    const successful = await client.payment.findMany({
      where: { bookingId, kind: 'booking', status: 'success' },
      select: { id: true, method: true, amount: true },
    });
    return resolveSettlementIdentity(
      booking?.settledPaymentId ?? null,
      successful,
    );
  }

  createPayment(
    data: Prisma.PaymentUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.create({ data });
  }

  /**
   * Claim the attempt row: only the request that still sees `pending` may
   * write the outcome, so two concurrent submits can never both report one
   * payment as settled/failed.
   */
  claimPendingPayment(
    id: string,
    data: Prisma.PaymentUpdateManyMutationInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.updateMany({
      where: { id, status: 'pending' },
      data,
    });
  }

  /**
   * Settle exactly once. The status guard stops a double settle; `expiresAt`
   * is compared in SQL so PostgreSQL's clock (not the Node process) decides
   * whether the payment window is still open. `expiresAt` is cleared because
   * a settled booking has no countdown left (contract §4.11), and
   * `settledPaymentId` is stamped in the same write so the winning charge is
   * durable identity, not an inference from row order.
   */
  settlePendingBooking(
    bookingId: string,
    paymentId: string,
    now: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.booking.updateMany({
      where: { id: bookingId, status: 'pending', expiresAt: { gt: now } },
      data: { status: 'paid', expiresAt: null, settledPaymentId: paymentId },
    });
  }

  // ── Transfers (recipient pays for the whole ticket) ──────────────────────

  /**
   * Owner-or-404 read for the recipient. Any status: a settled transfer has to
   * answer with its payment (the success page reloads), and a closed one still
   * has to explain itself instead of 404-ing.
   */
  getTransferForRecipient(
    transferId: string,
    recipientId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.findFirst({
      where: { id: transferId, recipientId },
      select: {
        id: true,
        status: true,
        amount: true,
        paymentExpiresAt: true,
        ticketId: true,
        ticket: { select: { bookingId: true } },
      },
    });
  }

  /**
   * Authoritative window check for a transfer charge, decided in SQL: only an
   * accepted transfer whose 15-minute window is still open can be paid.
   */
  getPayableTransfer(
    transferId: string,
    recipientId: string,
    now: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.findFirst({
      where: {
        id: transferId,
        recipientId,
        status: 'awaiting_payment',
        paymentExpiresAt: { gt: now },
      },
      select: {
        id: true,
        amount: true,
        paymentExpiresAt: true,
        ticketId: true,
        ticket: { select: { bookingId: true } },
      },
    });
  }

  getLiveTransferIntent(
    transferId: string,
    now: Date,
    method?: PaymentMethod,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.findFirst({
      where: {
        transferId,
        kind: 'transfer',
        status: 'pending',
        transactionRef: { not: null },
        expiresAt: { gt: now },
        ...(method ? { method } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  getLatestTransferPayment(
    transferId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.findFirst({
      where: { transferId, kind: 'transfer' },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Same contract as the booking flavour: only `pending` rows are swept. */
  expirePendingPaymentsForTransfer(
    transferId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.updateMany({
      where: { transferId, kind: 'transfer', status: 'pending' },
      data: { status: 'expired', reason: null },
    });
  }

  /**
   * The one write that decides who owns the deal: an accepted transfer is a
   * claimable slot, and the request that still sees `awaiting_payment` claims
   * it. `paymentExpiresAt` is cleared because the countdown is over, and
   * `settledPaymentId` records which charge won — the recipient-cancel refund
   * must return to that payment, not to a newer duplicate.
   */
  claimTransferSettlement(
    transferId: string,
    paymentId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.updateMany({
      where: { id: transferId, status: 'awaiting_payment' },
      data: {
        status: 'accepted',
        paymentExpiresAt: null,
        settledPaymentId: paymentId,
      },
    });
  }

  /**
   * Defensive unwind: the charge was captured but the ticket could no longer
   * change hands (expired/refunded between accept and capture). The deal must
   * not stay `accepted` — nobody owns anything.
   */
  expireAcceptedTransfer(
    transferId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.updateMany({
      where: { id: transferId, status: 'accepted' },
      data: { status: 'expired' },
    });
  }

  getTransferStatus(transferId: string, client: DatabaseClient = this.prisma) {
    return client.ticketTransfer.findUnique({
      where: { id: transferId },
      select: { status: true },
    });
  }

  /**
   * How `recipientId` acquired THIS ticket: the latest accepted transfer they
   * received. Chains are legal (a settled deal leaves the ticket `active`), so
   * a user can appear as recipient more than once — `updatedAt` order picks
   * the deal whose charge they actually paid most recently, which is the one
   * a forward transfer must refund.
   */
  getTicketAcquisitionTransfer(
    ticketId: string,
    recipientId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.findFirst({
      where: { ticketId, recipientId, status: 'accepted' },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, amount: true, settledPaymentId: true },
    });
  }

  /**
   * The charge that settled an accepted transfer deal — same identity rule as
   * the booking flavour: `settledPaymentId` was stamped by the claim write,
   * one successful charge is provable, several without a pointer is
   * `resolved: false`. Never a timestamp guess.
   */
  async getTransferSettlementPaymentRow(
    transferId: string,
    settledPaymentId: string | null,
    client: DatabaseClient = this.prisma,
  ) {
    const successful = await client.payment.findMany({
      where: { transferId, kind: 'transfer', status: 'success' },
      select: { id: true },
    });
    return resolveSettlementIdentity(settledPaymentId, successful);
  }

  // ── Webhook / reconciliation path ────────────────────────────────────────

  /**
   * A provider echoes the order id we gave it, so the attempt is the lookup
   * key. The booking comes along because settling needs its owner and status;
   * the transfer comes along because a `kind = 'transfer'` charge settles a
   * deal (ticket hand-over + sender refund) instead of a booking.
   */
  getPaymentByTransactionRef(
    transactionRef: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.findUnique({
      where: { transactionRef },
      include: {
        booking: { select: { id: true, userId: true, status: true } },
        transfer: {
          select: {
            id: true,
            ticketId: true,
            senderId: true,
            recipientId: true,
            status: true,
          },
        },
      },
    });
  }

  /**
   * Capture is a one-way gate: `pending` (still live) and `expired` (swept
   * while the user was paying) are the only states money-in can come from.
   * `failed` is terminal, so a late success never resurrects a declined attempt.
   */
  capturePayment(
    id: string,
    data: Prisma.PaymentUpdateManyMutationInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.updateMany({
      where: { id, status: { in: ['pending', 'expired'] } },
      data,
    });
  }

  getBookingStatus(id: string, client: DatabaseClient = this.prisma) {
    return client.booking.findUnique({
      where: { id },
      select: { status: true },
    });
  }

  getTicketByBookingId(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticket.findUnique({
      where: { bookingId },
      select: { id: true },
    });
  }

  /** The refund row is the outbox: the dispatch worker drains it, nothing here calls a provider. */
  createRefund(
    data: Prisma.RefundUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refund.create({ data });
  }

  // ── Refund dispatch (outbox worker) ─────────────────────────────────────

  /**
   * Refunds the worker may act on: fresh `pending` obligations plus `processing`
   * rows whose claim went stale (`updated_at` is the lease timestamp — the
   * claim write bumps it, so a crashed worker's row becomes claimable again).
   * Oldest first so a backlog drains in order.
   */
  getEligibleRefunds(staleBefore: Date, limit: number) {
    return this.prisma.refund.findMany({
      where: {
        OR: [
          { status: 'pending' },
          { status: 'processing', updatedAt: { lt: staleBefore } },
        ],
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
      include: {
        payment: {
          select: {
            id: true,
            method: true,
            amount: true,
            transactionRef: true,
            providerTransactionId: true,
            // VNPay refund handles — the refund API needs both verbatim.
            vnpTransactionNo: true,
            vnpTransactionDate: true,
            // Refund-status email: the payer is the recipient — for
            // `kind='transfer'` charges that is the transfer's recipient,
            // not the booking owner — and its ticket is the mail's CTA.
            kind: true,
            bookingId: true,
            booking: {
              select: {
                userId: true,
                ticket: { select: { id: true } },
              },
            },
            transfer: { select: { recipientId: true } },
          },
        },
      },
    });
  }

  /**
   * Atomic claim: only a row still `pending` (or stale-`processing`) may move
   * to `processing`, so two workers can never execute the same refund. The
   * claim does three things in one write:
   *
   * - stamps `providerRequestId = refund.id` — the stable key that makes
   *   every retry the same refund on the provider side;
   * - mints a fresh `claimToken` — ownership fencing: every later resolve is
   *   conditional on it, so a worker whose lease expired can never overwrite
   *   the result of the worker that re-claimed the row;
   * - increments `attempts` HERE, at claim time — a crash between claim and
   *   resolve still burns an attempt, so a crash-looping row hits the cap.
   *
   * Returns the AUTHORITATIVE post-claim `attempts`, read back inside the
   * same transaction by the just-minted token. The eligibility snapshot's
   * `attempts` is stale by definition once overlapping dispatches exist
   * (the cron lock TTL can expire mid-batch), so the cap decision must use
   * this value — never the snapshot's.
   */
  async claimRefund(id: string, staleBefore: Date, claimToken: string) {
    return this.withTransaction(async (client) => {
      const claimed = await client.refund.updateMany({
        where: {
          id,
          OR: [
            { status: 'pending' },
            { status: 'processing', updatedAt: { lt: staleBefore } },
          ],
        },
        data: {
          status: 'processing',
          providerRequestId: id,
          claimToken,
          attempts: { increment: 1 },
        },
      });
      if (claimed.count === 0) return { count: 0, attempts: null };
      // The token was minted by THIS claim, so this read can only see our
      // own write — the incremented counter is the claim's sequence number.
      const row = await client.refund.findFirst({
        where: { id, claimToken },
        select: { attempts: true },
      });
      return { count: 1, attempts: row?.attempts ?? null };
    });
  }

  /**
   * Write the attempt's outcome. Guarded by BOTH `processing` and the claim
   * token: a row that was resolved, re-queued or re-claimed by a newer worker
   * matches 0 rows — `count === 0` means lost ownership, never success.
   */
  resolveRefund(
    id: string,
    claimToken: string,
    data: Prisma.RefundUpdateManyMutationInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refund.updateMany({
      where: { id, status: 'processing', claimToken },
      data,
    });
  }

  // ── Email outbox (booking e-tickets) ──────────────────────────────

  /**
   * Producer write: the EmailMessage row commits with the settle, so a crash
   * after commit can never lose the e-ticket — the cron worker drains it.
   */
  createEmailMessage(
    data: Prisma.EmailMessageUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.emailMessage.create({ data });
  }

  /**
   * Everything the producer needs to snapshot the e-ticket payload, read
   * inside the settle transaction: showtime wall clock + movie/room/cinema
   * names + booked seat coordinates + SweetBox segments for the §4.1 label
   * parity (`buildSeatLabel`). `totalPrice` is the amount actually paid.
   */
  getBookingEticketSource(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        totalPrice: true,
        seats: {
          select: {
            seat: { select: { rowLabel: true, seatNumber: true } },
          },
        },
        showtime: {
          select: {
            date: true,
            startTime: true,
            movie: { select: { title: true } },
            room: {
              select: {
                name: true,
                nameVi: true,
                cinema: { select: { name: true } },
                seatConfigs: {
                  where: { seatType: { name: 'SweetBox' } },
                  select: {
                    rowLabel: true,
                    segmentStart: true,
                    segmentEnd: true,
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  /**
   * Messages the worker may act on: fresh `PENDING` rows plus `PROCESSING`
   * rows whose claim went stale (`updated_at` is the lease timestamp — the
   * claim write bumps it, so a crashed worker's row becomes claimable
   * again). Oldest first so a backlog drains in order. The recipient address
   * rides along so the worker never re-queries the user table.
   */
  getEligibleEmailMessages(staleBefore: Date, limit: number) {
    return this.prisma.emailMessage.findMany({
      where: {
        OR: [
          { status: EmailMessageStatus.PENDING },
          {
            status: EmailMessageStatus.PROCESSING,
            updatedAt: { lt: staleBefore },
          },
        ],
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
      include: { user: { select: { email: true } } },
    });
  }

  /**
   * Atomic claim — same contract as `claimRefund`: only a row still
   * `PENDING` (or stale-`PROCESSING`) moves to `PROCESSING`, the claim mints
   * a fresh `claimToken` (ownership fencing for every later resolve) and
   * increments `attempts` HERE so a crash between claim and resolve still
   * burns an attempt. Returns the AUTHORITATIVE post-claim `attempts`, read
   * back inside the same transaction by the just-minted token.
   */
  async claimEmailMessage(id: string, staleBefore: Date, claimToken: string) {
    return this.withTransaction(async (client) => {
      const claimed = await client.emailMessage.updateMany({
        where: {
          id,
          OR: [
            { status: EmailMessageStatus.PENDING },
            {
              status: EmailMessageStatus.PROCESSING,
              updatedAt: { lt: staleBefore },
            },
          ],
        },
        data: {
          status: EmailMessageStatus.PROCESSING,
          claimToken,
          attempts: { increment: 1 },
        },
      });
      if (claimed.count === 0) return { count: 0, attempts: null };
      // The token was minted by THIS claim, so this read can only see our
      // own write — the incremented counter is the claim's sequence number.
      const row = await client.emailMessage.findFirst({
        where: { id, claimToken },
        select: { attempts: true },
      });
      return { count: 1, attempts: row?.attempts ?? null };
    });
  }

  /**
   * Write the attempt's outcome. Guarded by BOTH `PROCESSING` and the claim
   * token: a row resolved, re-queued or re-claimed by a newer worker matches
   * 0 rows — `count === 0` means lost ownership, never success.
   */
  resolveEmailMessage(
    id: string,
    claimToken: string,
    data: Prisma.EmailMessageUpdateManyMutationInput,
  ) {
    return this.prisma.emailMessage.updateMany({
      where: {
        id,
        status: EmailMessageStatus.PROCESSING,
        claimToken,
      },
      data,
    });
  }

  // ── Settlement reconciliation (operator queue) ─────────────────────────

  /**
   * Record an obligation that cannot be a Refund row: the deal settled but
   * the payment to refund is unprovable. `transferId` is UNIQUE, so a
   * replayed settlement path cannot duplicate the record.
   */
  createSettlementReconciliation(
    data: Prisma.SettlementReconciliationUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.settlementReconciliation.create({ data });
  }

  /**
   * The operator queue: unresolved obligations oldest-first, with the handles
   * an admin needs to identify the deal (transfer status, booking status,
   * the incoming charge's method/amount).
   */
  getPendingSettlementReconciliations(limit = 100) {
    return this.prisma.settlementReconciliation.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: limit,
      include: {
        transfer: { select: { id: true, status: true, ticketId: true } },
        booking: { select: { id: true, status: true } },
        payment: { select: { id: true, method: true, amount: true } },
      },
    });
  }

  /**
   * Operator resolution. Conditional on still-`pending` so a double-submit
   * matches 0 rows instead of rewriting history; `resolved` rows keep their
   * note and timestamp as audit.
   */
  resolveSettlementReconciliation(id: string, resolutionNote: string | null) {
    return this.prisma.settlementReconciliation.updateMany({
      where: { id, status: 'pending' },
      data: {
        status: 'resolved',
        resolutionNote,
        resolvedAt: new Date(),
      },
    });
  }

  // ── Admin reconciliation queue ────────────────────────────────────────

  /** Obligations filtered by status, oldest first — the operator queue. */
  getAdminReconciliations({
    where,
    skip,
    take,
  }: {
    where: Prisma.SettlementReconciliationWhereInput;
    skip: number;
    take: number;
  }) {
    return this.prisma.settlementReconciliation.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      skip,
      take,
      include: ADMIN_RECONCILIATION_INCLUDE,
    });
  }

  countAdminReconciliations(where: Prisma.SettlementReconciliationWhereInput) {
    return this.prisma.settlementReconciliation.count({ where });
  }

  getAdminReconciliationById(id: string) {
    return this.prisma.settlementReconciliation.findUnique({
      where: { id },
      include: ADMIN_RECONCILIATION_INCLUDE,
    });
  }

  // ── Admin refund table ────────────────────────────────────────────────

  /** Refunds newest-first with the charge + booking-owner join. */
  getAdminRefunds({
    where,
    skip,
    take,
  }: {
    where: Prisma.RefundWhereInput;
    skip: number;
    take: number;
  }) {
    return this.prisma.refund.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
      include: ADMIN_REFUND_INCLUDE,
    });
  }

  countAdminRefunds(where: Prisma.RefundWhereInput) {
    return this.prisma.refund.count({ where });
  }

  getAdminRefundById(id: string) {
    return this.prisma.refund.findUnique({
      where: { id },
      include: ADMIN_REFUND_INCLUDE,
    });
  }

  /**
   * Operator retry of a terminally failed refund. Conditional on still-
   * `failed` so a double-submit or a row the worker already re-claimed
   * matches 0 rows — the service answers 409, never a silent rewrite.
   * `attempts`/`claimToken`/`failureReason`/`completedAt` reset so the
   * outbox worker treats the row as a fresh obligation.
   */
  retryFailedRefund(id: string) {
    return this.prisma.refund.updateMany({
      where: { id, status: 'failed' },
      data: {
        status: 'pending',
        attempts: 0,
        claimToken: null,
        failureReason: null,
        completedAt: null,
      },
    });
  }
}
