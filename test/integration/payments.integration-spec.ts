import { PrismaService } from '../../src/database/prisma/prisma.service';
import { PaymentsRepository } from '../../src/modules/payments/payments.repository';
import {
  createPrismaService,
  resetDb,
  seedBooking,
  seedPayment,
  seedPaymentMethodCatalog,
  seedRefund,
  seedShowtimeContext,
  seedTicket,
  seedTransfer,
  seedUser,
} from './helpers';

/**
 * Real-Postgres coverage for the money paths mocks cannot see: conditional
 * `updateMany` claims, unique-violation outbox rows and FK-backed settle
 * identity. Runs against `primeseat_test` — `resetDb` truncates every table
 * before each test, so specs must not depend on order.
 */
describe('PaymentsRepository (integration)', () => {
  let prisma: PrismaService;
  let repository: PaymentsRepository;

  beforeAll(async () => {
    prisma = createPrismaService();
    await prisma.$connect();
    repository = new PaymentsRepository(prisma);
  });

  afterAll(async () => {
    await prisma.onModuleDestroy();
  });

  beforeEach(async () => {
    await resetDb(prisma);
    await seedPaymentMethodCatalog(prisma);
  });

  /** pending booking + pending booking-kind payment, ready to race on. */
  async function seedPendingCharge() {
    const context = await seedShowtimeContext(prisma);
    const booking = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
    });
    const payment = await seedPayment(prisma, { bookingId: booking.id });
    return { booking, payment };
  }

  it('lets exactly one of two concurrent claims win a pending payment', async () => {
    const { payment } = await seedPendingCharge();
    const now = new Date();

    const [first, second] = await Promise.all([
      repository.claimPendingPayment(payment.id, {
        status: 'success',
        paidAt: now,
      }),
      repository.claimPendingPayment(payment.id, {
        status: 'failed',
        reason: 'payment_declined',
      }),
    ]);

    expect(first.count + second.count).toBe(1);
    const row = await prisma.payment.findUniqueOrThrow({
      where: { id: payment.id },
    });
    expect(['success', 'failed']).toContain(row.status);
    // The loser must not have stamped its outcome over the winner's.
    if (row.status === 'success') {
      expect(row.paidAt?.getTime()).toBe(now.getTime());
      expect(row.reason).toBeNull();
    } else {
      expect(row.reason).toBe('payment_declined');
      expect(row.paidAt).toBeNull();
    }
  });

  it('refuses to claim a payment that already left pending', async () => {
    const { payment } = await seedPendingCharge();
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'success' },
    });

    const result = await repository.claimPendingPayment(payment.id, {
      status: 'failed',
    });

    expect(result.count).toBe(0);
    const row = await prisma.payment.findUniqueOrThrow({
      where: { id: payment.id },
    });
    expect(row.status).toBe('success');
  });

  it('settles a pending booking exactly once and stamps the winning payment id', async () => {
    const { booking } = await seedPendingCharge();
    const paymentA = await seedPayment(prisma, { bookingId: booking.id });
    const paymentB = await seedPayment(prisma, { bookingId: booking.id });
    const now = new Date();

    const [settleA, settleB] = await Promise.all([
      repository.settlePendingBooking(booking.id, paymentA.id, now),
      repository.settlePendingBooking(booking.id, paymentB.id, now),
    ]);

    expect(settleA.count + settleB.count).toBe(1);
    const row = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(row.status).toBe('paid');
    expect(row.expiresAt).toBeNull();
    const winnerId = settleA.count === 1 ? paymentA.id : paymentB.id;
    expect(row.settledPaymentId).toBe(winnerId);
  });

  it('will not settle a booking whose payment window already closed', async () => {
    const { booking } = await seedPendingCharge();
    const payment = await seedPayment(prisma, { bookingId: booking.id });
    // expiresAt in the past → the SQL `expiresAt > now` clause must reject.
    await prisma.booking.update({
      where: { id: booking.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const result = await repository.settlePendingBooking(
      booking.id,
      payment.id,
      new Date(),
    );

    expect(result.count).toBe(0);
    const row = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(row.status).toBe('pending');
  });

  it('rejects a second settlement reconciliation for the same transfer', async () => {
    const context = await seedShowtimeContext(prisma);
    const sender = await seedUser(prisma);
    const recipient = await seedUser(prisma);
    const booking = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
      status: 'paid',
    });
    const ticket = await seedTicket(prisma, {
      bookingId: booking.id,
      ownerId: context.user.id,
    });
    const transfer = await seedTransfer(prisma, {
      ticketId: ticket.id,
      senderId: sender.id,
      recipientId: recipient.id,
      status: 'accepted',
    });
    const charge = await seedPayment(prisma, {
      bookingId: booking.id,
      kind: 'transfer',
      transferId: transfer.id,
      status: 'success',
    });

    const obligation = {
      transferId: transfer.id,
      bookingId: booking.id,
      paymentId: charge.id,
      reason: 'ambiguous_settlement_identity',
    };
    await repository.createSettlementReconciliation(obligation);

    // `transferId` is UNIQUE — a replayed settlement path cannot duplicate it.
    await expect(
      repository.createSettlementReconciliation(obligation),
    ).rejects.toMatchObject({ code: 'P2002' });

    const rows = await prisma.settlementReconciliation.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.status).toBe('pending');
  });

  it('sweeps only booking-kind pending payments, never a live transfer charge', async () => {
    const { booking, payment: bookingPayment } = await seedPendingCharge();
    const context = await seedShowtimeContext(prisma);
    const sender = await seedUser(prisma);
    const recipient = await seedUser(prisma);
    const paidBooking = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
      status: 'paid',
    });
    const ticket = await seedTicket(prisma, {
      bookingId: paidBooking.id,
      ownerId: context.user.id,
    });
    const transfer = await seedTransfer(prisma, {
      ticketId: ticket.id,
      senderId: sender.id,
      recipientId: recipient.id,
      status: 'awaiting_payment',
    });
    const transferPayment = await seedPayment(prisma, {
      bookingId: paidBooking.id,
      kind: 'transfer',
      transferId: transfer.id,
    });

    const result = await repository.expirePendingPaymentsForBooking(booking.id);

    expect(result.count).toBe(1);
    const bookingRow = await prisma.payment.findUniqueOrThrow({
      where: { id: bookingPayment.id },
    });
    const transferRow = await prisma.payment.findUniqueOrThrow({
      where: { id: transferPayment.id },
    });
    expect(bookingRow.status).toBe('expired');
    // The transfer charge hangs off the same booking id but owns its own
    // window — the booking sweep must leave it pending.
    expect(transferRow.status).toBe('pending');
  });

  it('fences refund claims: one worker wins, a stale token cannot resolve', async () => {
    const { booking } = await seedPendingCharge();
    const payment = await seedPayment(prisma, {
      bookingId: booking.id,
      status: 'success',
    });
    const refund = await seedRefund(prisma, { paymentId: payment.id });
    const staleBefore = new Date(Date.now() - 60_000);

    const [claimA, claimB] = await Promise.all([
      repository.claimRefund(refund.id, staleBefore, crypto.randomUUID()),
      repository.claimRefund(refund.id, staleBefore, crypto.randomUUID()),
    ]);

    // Exactly one claim matches; the loser sees count 0 and no attempts read.
    expect(claimA.count + claimB.count).toBe(1);
    const winner = claimA.count === 1 ? claimA : claimB;
    const loser = claimA.count === 1 ? claimB : claimA;
    expect(winner.attempts).toBe(1);
    expect(loser.attempts).toBeNull();

    const row = await prisma.refund.findUniqueOrThrow({
      where: { id: refund.id },
    });
    expect(row.status).toBe('processing');
    expect(row.attempts).toBe(1);
    expect(row.providerRequestId).toBe(refund.id);

    // A resolve guarded by a token that was never minted matches 0 rows.
    const bogusToken = crypto.randomUUID();
    const bogus = await repository.resolveRefund(refund.id, bogusToken, {
      status: 'succeeded',
    });
    expect(bogus.count).toBe(0);

    // The real claim token resolves once; a replay then matches 0 rows.
    const resolved = await repository.resolveRefund(
      refund.id,
      row.claimToken!,
      { status: 'succeeded', completedAt: new Date() },
    );
    expect(resolved.count).toBe(1);
    const replay = await repository.resolveRefund(refund.id, row.claimToken!, {
      status: 'failed',
    });
    expect(replay.count).toBe(0);

    const final = await prisma.refund.findUniqueOrThrow({
      where: { id: refund.id },
    });
    expect(final.status).toBe('succeeded');
  });
});
