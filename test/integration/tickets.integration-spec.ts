import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TicketsRepository } from '../../src/modules/tickets/tickets.repository';
import {
  createPrismaService,
  resetDb,
  seedBooking,
  seedPaymentMethodCatalog,
  seedShowtimeContext,
  seedTicket,
  seedTransfer,
  seedUser,
} from './helpers';

/**
 * Ticket lifecycle races: check-in claim, transfer accept/decline windows and
 * the ownership hand-over — all decided inside the UPDATE's WHERE clause.
 */
describe('TicketsRepository (integration)', () => {
  let prisma: PrismaService;
  let repository: TicketsRepository;

  beforeAll(async () => {
    prisma = createPrismaService();
    await prisma.$connect();
    repository = new TicketsRepository(prisma);
  });

  afterAll(async () => {
    await prisma.onModuleDestroy();
  });

  beforeEach(async () => {
    await resetDb(prisma);
    await seedPaymentMethodCatalog(prisma);
  });

  /** paid booking + active ticket owned by `context.user`. */
  async function seedOwnedTicket() {
    const context = await seedShowtimeContext(prisma);
    const booking = await seedBooking(prisma, {
      userId: context.user.id,
      showtimeId: context.showtime.id,
      status: 'paid',
      expiresAt: null,
    });
    const ticket = await seedTicket(prisma, {
      bookingId: booking.id,
      ownerId: context.user.id,
    });
    return { context, booking, ticket };
  }

  it('markTicketUsed claims an active ticket exactly once', async () => {
    const { ticket } = await seedOwnedTicket();
    const usedAt = new Date();

    const [first, second] = await Promise.all([
      repository.markTicketUsed(ticket.id, usedAt),
      repository.markTicketUsed(ticket.id, usedAt),
    ]);

    expect(first.count + second.count).toBe(1);
    const row = await prisma.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
    });
    expect(row.status).toBe('used');
    expect(row.usedAt?.getTime()).toBe(usedAt.getTime());
  });

  it('markTicketUsed refuses a revoked or already-terminal ticket', async () => {
    const { ticket: revoked } = await seedOwnedTicket();
    await prisma.ticket.update({
      where: { id: revoked.id },
      data: { revokedAt: new Date() },
    });
    const used = await repository.markTicketUsed(revoked.id, new Date());
    expect(used.count).toBe(0);

    const { ticket: spent } = await seedOwnedTicket();
    await prisma.ticket.update({
      where: { id: spent.id },
      data: { status: 'used' },
    });
    const again = await repository.markTicketUsed(spent.id, new Date());
    expect(again.count).toBe(0);
    const row = await prisma.ticket.findUniqueOrThrow({
      where: { id: spent.id },
    });
    expect(row.status).toBe('used');
  });

  it('startTransferPaymentWindow moves pending → awaiting_payment once', async () => {
    const { context, ticket } = await seedOwnedTicket();
    const sender = context.user;
    const recipient = await seedUser(prisma);
    const transfer = await seedTransfer(prisma, {
      ticketId: ticket.id,
      senderId: sender.id,
      recipientId: recipient.id,
      status: 'pending',
    });
    const deadline = new Date(Date.now() + 15 * 60_000);

    const [first, second] = await Promise.all([
      repository.startTransferPaymentWindow(transfer.id, deadline),
      repository.startTransferPaymentWindow(
        transfer.id,
        new Date(deadline.getTime() + 60_000),
      ),
    ]);

    expect(first.count + second.count).toBe(1);
    const row = await prisma.ticketTransfer.findUniqueOrThrow({
      where: { id: transfer.id },
    });
    expect(row.status).toBe('awaiting_payment');
    // The winner's deadline stands — the loser cannot extend the window.
    const winnerDeadline =
      first.count === 1 ? deadline.getTime() : deadline.getTime() + 60_000;
    expect(row.paymentExpiresAt?.getTime()).toBe(winnerDeadline);
  });

  it('declineTransfer only matches the named recipient on an open deal', async () => {
    const { context, ticket } = await seedOwnedTicket();
    const sender = context.user;
    const recipient = await seedUser(prisma);
    const stranger = await seedUser(prisma);
    const transfer = await seedTransfer(prisma, {
      ticketId: ticket.id,
      senderId: sender.id,
      recipientId: recipient.id,
      status: 'awaiting_payment',
      paymentExpiresAt: new Date(Date.now() + 60_000),
    });

    const wrongParty = await repository.declineTransfer(
      transfer.id,
      stranger.id,
    );
    expect(wrongParty.count).toBe(0);

    const declined = await repository.declineTransfer(
      transfer.id,
      recipient.id,
    );
    expect(declined.count).toBe(1);
    const row = await prisma.ticketTransfer.findUniqueOrThrow({
      where: { id: transfer.id },
    });
    expect(row.status).toBe('declined');
    expect(row.paymentExpiresAt).toBeNull();

    // A settled/closed deal can never be declined twice.
    const replay = await repository.declineTransfer(transfer.id, recipient.id);
    expect(replay.count).toBe(0);
  });

  it('claimOwnership moves the ticket only while sender still owns it active', async () => {
    const { context, ticket } = await seedOwnedTicket();
    const sender = context.user;
    const recipient = await seedUser(prisma);
    const newQr = 'rotated-qr-token';

    // Wrong sender must not be able to hand the ticket away.
    const impostor = await repository.claimOwnership(
      ticket.id,
      recipient.id,
      sender.id,
      newQr,
    );
    expect(impostor.count).toBe(0);

    const claimed = await repository.claimOwnership(
      ticket.id,
      sender.id,
      recipient.id,
      newQr,
    );
    expect(claimed.count).toBe(1);
    const row = await prisma.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
    });
    expect(row.ownerId).toBe(recipient.id);
    expect(row.qrToken).toBe(newQr);
    expect(row.revokedAt).toBeNull();

    // Once ownership moved, the old sender can never claim it back.
    const stale = await repository.claimOwnership(
      ticket.id,
      sender.id,
      recipient.id,
      'another-qr',
    );
    expect(stale.count).toBe(0);
  });
});
