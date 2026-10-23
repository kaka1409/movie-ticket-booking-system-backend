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
   */
  expirePendingPaymentsForBooking(
    bookingId: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.updateMany({
      where: { bookingId, status: 'pending' },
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

  // ── Webhook / reconciliation path ────────────────────────────────────────

  /**
   * A provider echoes the order id we gave it, so the attempt is the lookup
   * key. The booking comes along because settling needs its owner and status.
   */
  getPaymentByTransactionRef(
    transactionRef: string,
    client: DatabaseClient = this.prisma,
  ) {
    return client.payment.findUnique({
      where: { transactionRef },
      include: {
        booking: { select: { id: true, userId: true, status: true } },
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
