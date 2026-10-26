import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { PaymentMethod, Prisma } from 'src/generated/prisma/client';
import type { DatabaseClient } from 'src/common/types/database-client.type';

@Injectable()
export class PaymentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Service-owned transaction boundary: the callback gets a client to pass down. */
  withTransaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  /** Catalog rows in display order — the wire shape is shaped by the service. */
  getPaymentMethodOptions(client: DatabaseClient = this.prisma) {
    return client.paymentMethodOption.findMany({
      orderBy: { sortOrder: 'asc' },
    });
  }

  /** Admin table = same query, runtime `enabled` state is attached by the service. */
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

  getLatestPendingBookingPayment(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.findFirst({
      where: { bookingId, kind: 'booking', status: 'pending' },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
  }

  getLatestSuccessfulBookingPayment(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.findFirst({
      where: { bookingId, kind: 'booking', status: 'success' },
      orderBy: { createdAt: 'desc' },
      select: { transactionRef: true },
    });
  }

  /** Same row, but with the fields a refund has to point at. */
  getLatestSuccessfulBookingPaymentRow(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.findFirst({
      where: { bookingId, kind: 'booking', status: 'success' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, method: true, amount: true },
    });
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
   * a settled booking has no countdown left (contract §4.11).
   */
  settlePendingBooking(
    bookingId: string,
    now: Date,
    client: DatabaseClient = this.prisma,
  ) {
    return client.booking.updateMany({
      where: { id: bookingId, status: 'pending', expiresAt: { gt: now } },
      data: { status: 'paid', expiresAt: null },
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
   * it. `paymentExpiresAt` is cleared because the countdown is over.
   */
  claimTransferSettlement(
    transferId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.ticketTransfer.updateMany({
      where: { id: transferId, status: 'awaiting_payment' },
      data: { status: 'accepted', paymentExpiresAt: null },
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

  /** The refund row is the outbox: P6 sends it, nothing here calls a provider. */
  createRefund(
    data: Prisma.RefundUncheckedCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.refund.create({ data });
  }
}
