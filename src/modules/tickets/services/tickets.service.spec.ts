import { HttpStatus, NotFoundException } from '@nestjs/common';
import { TicketsService } from './tickets.service';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { getShowtimeEnd } from 'src/common/utils/showtime-time';
import {
  showtimeEndingInMinutes,
  showtimeStartingInMinutes,
  wallClockTime,
} from 'src/common/utils/showtime-fixture';

// ESM-only (@nestjs/config, @nestjs/schedule) and the generated Prisma client
// cannot load under jest — injected fakes only, so mock the modules away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_MINUTE: '* * * * *' },
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('../../seats/services/seats.service', () => ({
  SeatsService: class SeatsService {},
}));
jest.mock('../../notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));
jest.mock('src/integrations/redis/redis-lock.service', () => ({
  RedisLockService: class RedisLockService {},
}));

/** Showtime ending `minutesFromNow` from now (negative = already ended). */
function showtimeEndingIn(minutesFromNow: number) {
  return showtimeEndingInMinutes(minutesFromNow);
}

function harness(
  candidates: { id: string; showtime: ReturnType<typeof showtimeEndingIn> }[],
) {
  const expireCalls: string[][] = [];
  const closedCalls: string[][] = [];
  const repository = {
    getActiveTicketsUpTo: (): Promise<
      {
        id: string;
        booking: { showtime: ReturnType<typeof showtimeEndingIn> };
      }[]
    > =>
      Promise.resolve(
        candidates.map((candidate) => ({
          id: candidate.id,
          booking: { showtime: candidate.showtime },
        })),
      ),
    // The sweep owns one transaction boundary; the fake runs the callback with
    // a stand-in client — repository methods are fakes, so `client` is opaque.
    withTransaction: <T>(fn: (client: unknown) => Promise<T>): Promise<T> =>
      fn({}),
    expireTickets: (ids: string[]): Promise<{ count: number }> => {
      expireCalls.push(ids);
      return Promise.resolve({ count: ids.length });
    },
    expireOpenTransfersForTickets: (
      ids: string[],
    ): Promise<{ count: number }> => {
      closedCalls.push(ids);
      return Promise.resolve({ count: ids.length });
    },
  };

  const redisLock = {
    withLock: async (_key: string, _ttl: number, fn: () => Promise<unknown>) =>
      fn(),
  };

  const service = new TicketsService(
    repository as unknown as import('../tickets.repository').TicketsRepository,
    {} as unknown as import('../../seats/services/seats.service').SeatsService,
    {} as unknown as import('./ticket-qr.service').TicketQrService,
    {} as unknown as import('../../notifications/notifications.service').NotificationsService,
    redisLock as never,
  );

  return { service, expireCalls, closedCalls };
}

describe('TicketsService.expireOverdueTickets', () => {
  it('expires only tickets whose showtime already ended', async () => {
    const ended = showtimeEndingIn(-60);
    const ongoing = showtimeEndingIn(60);
    const { service, expireCalls, closedCalls } = harness([
      { id: 't-ended', showtime: ended },
      { id: 't-ongoing', showtime: ongoing },
    ]);

    // Guard the fixture: the split must be decided by the showtime end, not by us.
    expect(getShowtimeEnd(ended).getTime()).toBeLessThan(Date.now());
    expect(getShowtimeEnd(ongoing).getTime()).toBeGreaterThan(Date.now());

    await service.expireOverdueTickets();

    expect(expireCalls).toEqual([['t-ended']]);
    // Same id set in the same pass — a ticket must never be `expired` while a
    // transfer still claims it.
    expect(closedCalls).toEqual([['t-ended']]);
  });

  it('writes nothing when no showtime has ended', async () => {
    const { service, expireCalls, closedCalls } = harness([
      { id: 't-ongoing', showtime: showtimeEndingIn(30) },
    ]);

    await service.expireOverdueTickets();

    expect(expireCalls).toHaveLength(0);
    expect(closedCalls).toHaveLength(0);
  });
});

interface ReminderNotice {
  userId: string;
  ticketId: string;
  movieTitle?: string;
  showtimeStartAt: string;
}

/**
 * Reminder sweep harness. The showtime columns come from
 * `showtimeStartingInMinutes`, so the window math runs against the same
 * encoded wall clock the repository reads in production.
 */
function reminderHarness({
  minutesToStart,
  issuedMinutesBeforeStart = 48 * 60,
  claimCount = 1,
}: {
  minutesToStart: number;
  issuedMinutesBeforeStart?: number;
  claimCount?: number;
}) {
  const now = Date.now();
  const start = new Date(now + minutesToStart * 60_000);
  const showtime = showtimeStartingInMinutes(minutesToStart, 120, now);

  const claimCalls: string[] = [];
  const notices: ReminderNotice[] = [];
  const windows: { earliest: Date; latest: Date }[] = [];

  const repository = {
    getTicketsDueForReminder: (earliest: Date, latest: Date) => {
      windows.push({ earliest, latest });
      return Promise.resolve([
        {
          id: 't-1',
          ownerId: 'u-1',
          issuedAt: new Date(
            start.getTime() - issuedMinutesBeforeStart * 60_000,
          ),
          booking: {
            showtime: { ...showtime, movie: { title: 'Dune: Part Two' } },
          },
        },
      ]);
    },
    claimReminder: (ticketId: string) => {
      claimCalls.push(ticketId);
      return Promise.resolve({ count: claimCount });
    },
  };

  const redisLock = {
    withLock: async (_key: string, _ttl: number, fn: () => Promise<unknown>) =>
      fn(),
  };

  const service = new TicketsService(
    repository as unknown as import('../tickets.repository').TicketsRepository,
    {} as unknown as import('../../seats/services/seats.service').SeatsService,
    {} as unknown as import('./ticket-qr.service').TicketQrService,
    {
      notifyShowtimeReminder: (input: ReminderNotice) => {
        notices.push(input);
        return Promise.resolve();
      },
    } as unknown as import('../../notifications/notifications.service').NotificationsService,
    redisLock as never,
  );

  return { service, claimCalls, notices, windows };
}

describe('TicketsService.sendShowtimeReminders', () => {
  it('claims the one-shot flag and notifies the owner inside the window', async () => {
    const h = reminderHarness({ minutesToStart: 6 * 60 });

    await h.service.sendShowtimeReminders();

    expect(h.claimCalls).toEqual(['t-1']);
    expect(h.notices).toHaveLength(1);
    expect(h.notices[0]).toMatchObject({
      userId: 'u-1',
      ticketId: 't-1',
      movieTitle: 'Dune: Part Two',
    });
    // The notice states the real start instant, not the raw wall-clock columns.
    expect(new Date(h.notices[0].showtimeStartAt).getTime()).toBeGreaterThan(
      Date.now() + 5.9 * 3_600_000,
    );
  });

  it('skips a showtime further out than the lead window', async () => {
    const h = reminderHarness({ minutesToStart: 20 * 60 });

    await h.service.sendShowtimeReminders();

    expect(h.claimCalls).toEqual([]);
    expect(h.notices).toEqual([]);
  });

  it('skips a showtime that already started', async () => {
    const h = reminderHarness({ minutesToStart: -30 });

    await h.service.sendShowtimeReminders();

    expect(h.claimCalls).toEqual([]);
    expect(h.notices).toEqual([]);
  });

  it('skips a ticket sold inside the window — the buyer cannot have forgotten', async () => {
    const h = reminderHarness({
      minutesToStart: 6 * 60,
      issuedMinutesBeforeStart: 60,
    });

    await h.service.sendShowtimeReminders();

    expect(h.claimCalls).toEqual([]);
    expect(h.notices).toEqual([]);
  });

  it('stays silent when the claim loses (another instance, or the ticket changed)', async () => {
    const h = reminderHarness({ minutesToStart: 6 * 60, claimCount: 0 });

    await h.service.sendShowtimeReminders();

    expect(h.claimCalls).toEqual(['t-1']);
    expect(h.notices).toEqual([]);
  });

  it('asks for a date window that also covers tomorrow', async () => {
    const h = reminderHarness({ minutesToStart: 6 * 60 });

    await h.service.sendShowtimeReminders();

    // `date` is UTC-encoded wall clock while the lead is a real instant, so the
    // bound must reach past the lead itself or a near-midnight showtime is missed.
    expect(h.windows[0].latest.getTime()).toBeGreaterThan(
      Date.now() + 12 * 3_600_000,
    );
  });
});

/** Summary-row fixture — only the fields the listing path reads/shapes. */
function summaryRow({
  id,
  ownerId,
  status,
  endInMinutes,
  transfers = [],
  payments = [],
  bookingUserId = 'u-1',
}: {
  id: string;
  ownerId: string;
  status: string;
  endInMinutes: number;
  transfers?: unknown[];
  payments?: unknown[];
  bookingUserId?: string;
}) {
  const showtime = showtimeEndingIn(endInMinutes);
  return {
    id,
    ownerId,
    status,
    issuedAt: new Date(),
    transfers,
    booking: {
      id: `b-${id}`,
      userId: bookingUserId,
      status: 'paid',
      settledPaymentId: null,
      totalPrice: 150000,
      payments,
      showtime: {
        ...showtime,
        roomId: 'room-1',
        format: { name: '2D' },
        movie: { title: 'Test Movie', slug: 'test-movie', posterUrl: null },
        room: { name: 'Room 1', cinema: { name: 'PrimeSeat' } },
      },
      seats: [],
    },
  };
}

function listingHarness(rows: ReturnType<typeof summaryRow>[]) {
  const repository = {
    getTicketsByOwnerId: (ownerId: string): Promise<unknown[]> =>
      Promise.resolve(rows.filter((row) => row.ownerId === ownerId)),
    getTicketsForPast: (): Promise<unknown[]> => Promise.resolve(rows),
  };
  const seatsService = {
    loadSweetboxSegments: (): Promise<Map<string, never>> =>
      Promise.resolve(new Map<string, never>()),
  };
  const service = new TicketsService(
    repository as unknown as import('../tickets.repository').TicketsRepository,
    seatsService as unknown as import('../../seats/services/seats.service').SeatsService,
    {} as unknown as import('./ticket-qr.service').TicketQrService,
    {} as unknown as import('../../notifications/notifications.service').NotificationsService,
    {} as never,
  );
  return { service };
}

describe('TicketsService ticket listing', () => {
  const acceptedTransfer = {
    id: 'tr-1',
    status: 'accepted',
    senderId: 'u-1',
    recipientId: 'u-2',
    sender: { fullname: 'Nguyen Van A' },
    recipient: { fullname: 'Nguyen Van B' },
  };

  it('files a transferred-away ticket under past, before its showtime ends', async () => {
    const mine = summaryRow({
      id: 't-mine',
      ownerId: 'u-1',
      status: 'active',
      endInMinutes: 120,
    });
    const sentAway = summaryRow({
      id: 't-sent',
      ownerId: 'u-2',
      status: 'active',
      endInMinutes: 120,
      transfers: [acceptedTransfer],
    });
    const { service } = listingHarness([mine, sentAway]);

    const upcoming = await service.getUpcomingTickets('u-1', 1, 20);
    const past = await service.getPastTickets('u-1', 1, 20);

    // Upcoming is what I can still use — the ticket I gave away is not mine.
    expect(upcoming.items.map((item) => item.ticketId)).toEqual(['t-mine']);
    expect(past.items.map((item) => item.ticketId)).toEqual(['t-sent']);
    expect(past.items[0].transfer).toEqual({
      direction: 'sent',
      counterpartyName: 'Nguyen Van B',
    });
  });

  it('keeps a received ticket upcoming as long as it is usable', async () => {
    const received = summaryRow({
      id: 't-received',
      ownerId: 'u-2',
      status: 'active',
      endInMinutes: 120,
      transfers: [
        {
          id: 'tr-1',
          status: 'accepted',
          senderId: 'u-1',
          recipientId: 'u-2',
          sender: { fullname: 'Nguyen Van A' },
          recipient: { fullname: 'Nguyen Van B' },
        },
      ],
    });
    const { service } = listingHarness([received]);

    const upcoming = await service.getUpcomingTickets('u-2', 1, 20);
    const past = await service.getPastTickets('u-2', 1, 20);

    expect(upcoming.items.map((item) => item.ticketId)).toEqual(['t-received']);
    expect(past.items).toHaveLength(0);
  });

  const openTransfer = {
    id: 'tr-1',
    status: 'awaiting_payment',
    senderId: 'u-1',
    recipientId: 'u-2',
    amount: 150000,
    settledPaymentId: null,
    sender: { fullname: 'Nguyen Van A' },
    recipient: { fullname: 'Nguyen Van B' },
  };

  const bookingPaymentWithRefund = (status: string) => [
    {
      id: 'pay-1',
      kind: 'booking',
      status: 'success',
      transferId: null,
      refunds: [
        {
          id: 'r-1',
          amount: 150000,
          status,
          createdAt: new Date('2026-10-11T12:00:00Z'),
        },
      ],
    },
  ];

  it('files a ticket with an in-flight refund under processing — from every bucket', async () => {
    // The bug being fixed: a cancelled ticket hit Past the moment the refund
    // row was written, while the money was still in flight.
    const cancelled = summaryRow({
      id: 't-ref',
      ownerId: 'u-1',
      status: 'refunded',
      endInMinutes: 120,
      payments: bookingPaymentWithRefund('pending'),
    });
    const { service } = listingHarness([cancelled]);

    const processing = await service.getProcessingTickets('u-1', 1, 20);
    const past = await service.getPastTickets('u-1', 1, 20);
    const upcoming = await service.getUpcomingTickets('u-1', 1, 20);

    expect(processing.items.map((item) => item.ticketId)).toEqual(['t-ref']);
    expect(processing.items[0].obligation).toEqual({
      kind: 'refund',
      direction: 'received',
      amount: 150000,
      refundStatus: 'pending',
    });
    expect(processing.items[0].refundStatus).toBe('pending');
    expect(past.items).toHaveLength(0);
    expect(upcoming.items).toHaveLength(0);
  });

  it('keeps a failed refund in processing — it needs a human, not silence', async () => {
    const cancelled = summaryRow({
      id: 't-ref',
      ownerId: 'u-1',
      status: 'refunded',
      endInMinutes: 120,
      payments: bookingPaymentWithRefund('failed'),
    });
    const { service } = listingHarness([cancelled]);

    const processing = await service.getProcessingTickets('u-1', 1, 20);
    const past = await service.getPastTickets('u-1', 1, 20);

    expect(processing.items.map((item) => item.ticketId)).toEqual(['t-ref']);
    expect(processing.items[0].obligation?.refundStatus).toBe('failed');
    expect(past.items).toHaveLength(0);
  });

  it('releases the ticket to past once the refund succeeded', async () => {
    const cancelled = summaryRow({
      id: 't-ref',
      ownerId: 'u-1',
      status: 'refunded',
      endInMinutes: 120,
      payments: bookingPaymentWithRefund('succeeded'),
    });
    const { service } = listingHarness([cancelled]);

    const processing = await service.getProcessingTickets('u-1', 1, 20);
    const past = await service.getPastTickets('u-1', 1, 20);

    expect(processing.items).toHaveLength(0);
    expect(past.items.map((item) => item.ticketId)).toEqual(['t-ref']);
    // The history card still says a refund happened — just resolved.
    expect(past.items[0].refundStatus).toBe('succeeded');
    expect(past.items[0].obligation).toBeNull();
  });

  it('files a transferred-away ticket under processing while its booking refund is open', async () => {
    // Ownership moved on accept, but the sender's original payment refund is
    // still pending — the money obligation outlives the hand-over.
    const sentAway = summaryRow({
      id: 't-sent',
      ownerId: 'u-2',
      status: 'active',
      endInMinutes: 120,
      bookingUserId: 'u-1',
      transfers: [
        {
          id: 'tr-1',
          status: 'accepted',
          senderId: 'u-1',
          recipientId: 'u-2',
          amount: 150000,
          settledPaymentId: null,
          sender: { fullname: 'Nguyen Van A' },
          recipient: { fullname: 'Nguyen Van B' },
        },
      ],
      payments: bookingPaymentWithRefund('processing'),
    });
    const { service } = listingHarness([sentAway]);

    const processing = await service.getProcessingTickets('u-1', 1, 20);
    const past = await service.getPastTickets('u-1', 1, 20);

    expect(processing.items.map((item) => item.ticketId)).toEqual(['t-sent']);
    expect(processing.items[0].obligation).toEqual({
      kind: 'refund',
      direction: 'sent',
      amount: 150000,
      refundStatus: 'processing',
    });
    expect(past.items).toHaveLength(0);
  });

  it('files a ticket awaiting the recipient’s payment under processing', async () => {
    // awaiting_payment: QR revoked, deal open — previously leaked into
    // upcoming because the old filter only checked showtime/status.
    const mine = summaryRow({
      id: 't-mine',
      ownerId: 'u-1',
      status: 'active',
      endInMinutes: 120,
      transfers: [openTransfer],
    });
    const { service } = listingHarness([mine]);

    const processing = await service.getProcessingTickets('u-1', 1, 20);
    const upcoming = await service.getUpcomingTickets('u-1', 1, 20);
    const past = await service.getPastTickets('u-1', 1, 20);

    expect(processing.items.map((item) => item.ticketId)).toEqual(['t-mine']);
    expect(processing.items[0].obligation).toEqual({
      kind: 'transfer_payment',
      direction: 'received',
      amount: 150000,
    });
    expect(upcoming.items).toHaveLength(0);
    // The deal is a live money obligation, so it is processing — not past.
    expect(past.items).toHaveLength(0);
  });

  it('files a pending (undecided) offer under processing for the sender', async () => {
    const mine = summaryRow({
      id: 't-mine',
      ownerId: 'u-1',
      status: 'active',
      endInMinutes: 120,
      transfers: [{ ...openTransfer, status: 'pending' }],
    });
    const { service } = listingHarness([mine]);

    const processing = await service.getProcessingTickets('u-1', 1, 20);
    const upcoming = await service.getUpcomingTickets('u-1', 1, 20);
    const past = await service.getPastTickets('u-1', 1, 20);

    expect(processing.items.map((item) => item.ticketId)).toEqual(['t-mine']);
    expect(processing.items[0].obligation).toEqual({
      kind: 'transfer_offer',
      direction: 'sent',
      amount: 150000,
    });
    expect(upcoming.items).toHaveLength(0);
    expect(past.items).toHaveLength(0);
  });
});

describe('TicketsService mutation preambles', () => {
  /** The one row `getTicketForMutation` guards with, per case. */
  function ticketRow(overrides: Record<string, unknown> = {}) {
    return {
      id: 't-1',
      ownerId: 'u-1',
      status: 'active',
      revokedAt: null,
      transfers: [] as { id: string }[],
      ...overrides,
    };
  }

  function preambleService(ticket: unknown) {
    return new TicketsService(
      {
        getTicketForMutation: () => Promise.resolve(ticket),
      } as unknown as import('../tickets.repository').TicketsRepository,
      {} as unknown as import('../../seats/services/seats.service').SeatsService,
      {} as unknown as import('./ticket-qr.service').TicketQrService,
      {} as unknown as import('../../notifications/notifications.service').NotificationsService,
      {} as never,
    );
  }

  async function rejectionOf(run: () => Promise<unknown>) {
    try {
      await run();
    } catch (error: unknown) {
      return error;
    }
    throw new Error('expected the call to reject');
  }

  it('hands an ownership-only guard a ticket a pending transfer revoked', async () => {
    const revoked = ticketRow({
      revokedAt: new Date(),
      transfers: [{ id: 'tr-1' }],
    });
    const ticket = await preambleService(revoked).requireOwnedTicket(
      't-1',
      'u-1',
    );

    expect(ticket.id).toBe('t-1');
  });

  it('keeps the active guard rejecting a revoked ticket', async () => {
    const service = preambleService(ticketRow({ revokedAt: new Date() }));

    const error = await rejectionOf(() =>
      service.requireActiveOwnedTicket('t-1', 'u-1'),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(ERROR_CODES.TICKET_NOT_ACTIVE);
  });

  it('reports the pending transfer instead of the revoke it caused', async () => {
    // Opening a transfer sets `revokedAt`, so checking the state first would
    // answer TICKET_NOT_ACTIVE and hide the actionable reason.
    const service = preambleService(
      ticketRow({ revokedAt: new Date(), transfers: [{ id: 'tr-1' }] }),
    );

    const error = await rejectionOf(() =>
      service.requireModifiableTicket('t-1', 'u-1'),
    );

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(
      ERROR_CODES.TICKET_TRANSFER_PENDING,
    );
    expect((error as AppException).getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('still answers TICKET_NOT_ACTIVE for a refunded ticket', async () => {
    const service = preambleService(ticketRow({ status: 'refunded' }));

    const error = await rejectionOf(() =>
      service.requireModifiableTicket('t-1', 'u-1'),
    );

    expect((error as AppException).code).toBe(ERROR_CODES.TICKET_NOT_ACTIVE);
  });

  it('hides another user ticket behind the same 404 on every preamble', async () => {
    const service = preambleService(ticketRow({ ownerId: 'u-2' }));

    const guards: (() => Promise<unknown>)[] = [
      () => service.requireOwnedTicket('t-1', 'u-1'),
      () => service.requireActiveOwnedTicket('t-1', 'u-1'),
      () => service.requireModifiableTicket('t-1', 'u-1'),
    ];
    for (const guard of guards) {
      await expect(guard()).rejects.toBeInstanceOf(NotFoundException);
    }
  });
});

describe('TicketsService.moveTicketOwnership', () => {
  function ownershipService(claimedCount: number) {
    const claims: {
      ticketId: string;
      senderId: string;
      recipientId: string;
      qrToken: string;
    }[] = [];
    const service = new TicketsService(
      {
        claimOwnership: (
          ticketId: string,
          senderId: string,
          recipientId: string,
          qrToken: string,
        ) => {
          claims.push({ ticketId, senderId, recipientId, qrToken });
          return Promise.resolve({ count: claimedCount });
        },
      } as unknown as import('../tickets.repository').TicketsRepository,
      {} as unknown as import('../../seats/services/seats.service').SeatsService,
      {
        mintQrToken: () => 'new-qr-token',
      } as unknown as import('./ticket-qr.service').TicketQrService,
      {} as unknown as import('../../notifications/notifications.service').NotificationsService,
      {} as never,
    );
    return { service, claims };
  }

  it('rotates the credential and hands the ticket to the recipient', async () => {
    const { service, claims } = ownershipService(1);

    const qrToken = await service.moveTicketOwnership(
      't-1',
      'u-1',
      'u-2',
      {} as never,
    );

    // A fresh token per settlement: the sender's old credential may be
    // screenshotted, so it can never survive the hand-over.
    expect(qrToken).toBe('new-qr-token');
    expect(claims).toEqual([
      {
        ticketId: 't-1',
        senderId: 'u-1',
        recipientId: 'u-2',
        qrToken: 'new-qr-token',
      },
    ]);
  });

  it('answers null when the sender no longer owns an active ticket', async () => {
    const { service } = ownershipService(0);

    await expect(
      service.moveTicketOwnership('t-1', 'u-1', 'u-2', {} as never),
    ).resolves.toBeNull();
  });
});

describe('TicketsService.getTicketDetail', () => {
  /** A transfer row as `TICKET_DETAIL_INCLUDE` returns it. */
  function transferRow({
    id,
    status,
    senderId,
    recipientId,
    settledPaymentId = null,
  }: {
    id: string;
    status: string;
    senderId: string;
    recipientId: string;
    settledPaymentId?: string | null;
  }) {
    return {
      id,
      status,
      senderId,
      recipientId,
      amount: 150000,
      settledPaymentId,
      paymentExpiresAt: null,
      createdAt: new Date('2026-10-11T11:00:00Z'),
      updatedAt: new Date('2026-10-11T11:20:00Z'),
      sender: {
        id: senderId,
        fullname: 'Nguyen Van A',
        email: 'a@example.com',
        avatarUrl: null,
      },
      recipient: {
        id: recipientId,
        fullname: 'Nguyen Van B',
        email: 'b@example.com',
        avatarUrl: null,
      },
    };
  }

  /** A payment row as `BOOKING_DETAIL_INCLUDE` returns it. */
  function detailPayment({
    id,
    kind = 'booking',
    status = 'success',
    transferId = null,
    method = 'simulated',
    refunds = [],
  }: {
    id: string;
    kind?: string;
    status?: string;
    transferId?: string | null;
    method?: string;
    refunds?: ReturnType<typeof detailRefund>[];
  }) {
    return {
      id,
      bookingId: 'b-1',
      transferId,
      method,
      amount: 150000,
      status,
      reason: null,
      transactionRef: null,
      kind,
      providerRequestId: null,
      providerTransactionId: null,
      vnpTransactionNo: null,
      vnpTransactionDate: null,
      payUrl: null,
      qrPayload: null,
      deeplink: null,
      expiresAt: null,
      ipnReceivedAt: null,
      paidAt: null,
      rawIpn: null,
      createdAt: new Date('2026-10-11T10:00:00Z'),
      updatedAt: new Date('2026-10-11T10:00:00Z'),
      refunds,
    };
  }

  function detailRefund({
    id,
    paymentId,
    amount = 150000,
    status = 'succeeded',
    createdAt = new Date('2026-10-12T00:00:00Z'),
  }: {
    id: string;
    paymentId: string;
    amount?: number;
    status?: string;
    createdAt?: Date;
  }) {
    return {
      id,
      paymentId,
      amount,
      status,
      reason: 'user_cancelled',
      providerRequestId: null,
      providerRefundId: null,
      rawPayload: null,
      failureReason: null,
      attempts: 1,
      claimToken: null,
      createdAt,
      updatedAt: createdAt,
      completedAt: status === 'succeeded' ? createdAt : null,
    };
  }

  /**
   * Full detail row — the service maps it through the real ticket mapper, so
   * the booking subtree has to satisfy `toBookingDetail`.
   */
  function detailRow({
    ownerId = 'u-1',
    status = 'active',
    transfers = [] as ReturnType<typeof transferRow>[],
    payments = [] as ReturnType<typeof detailPayment>[],
    userId = 'u-1',
    settledPaymentId = null as string | null,
  } = {}) {
    return {
      id: 't-1',
      ownerId,
      status,
      qrToken: 'raw-token',
      issuedAt: new Date('2026-10-11T10:05:00Z'),
      usedAt: null,
      revokedAt: null,
      transfers,
      booking: {
        id: 'b-1',
        userId,
        settledPaymentId,
        status: 'paid',
        totalPrice: 150000,
        contactName: null,
        contactPhone: null,
        contactEmail: null,
        expiresAt: null,
        createdAt: new Date('2026-10-11T10:00:00Z'),
        payments,
        seats: [],
        combos: [],
        foods: [],
        showtime: {
          id: 'st-1',
          date: new Date('2026-10-20T00:00:00Z'),
          startTime: wallClockTime(19, 0),
          endTime: wallClockTime(21, 0),
          format: { name: '2D' },
          movie: {
            id: 'm-1',
            title: 'Test Movie',
            slug: 'test-movie',
            posterUrl: null,
            duration: 120,
            ageRating: { name: 'P' },
          },
          room: {
            id: 'room-1',
            name: 'Room 1',
            cinema: { id: 'c-1', name: 'PrimeSeat', address: 'Address' },
          },
        },
      },
    };
  }

  function detailService(ticket: unknown) {
    const built: string[] = [];
    const service = new TicketsService(
      {
        getTicketDetail: () => Promise.resolve(ticket),
      } as unknown as import('../tickets.repository').TicketsRepository,
      {
        loadSweetboxSegments: () => Promise.resolve(new Map()),
      } as unknown as import('../../seats/services/seats.service').SeatsService,
      {
        buildQrScanPayload: (id: string, token: string) => {
          built.push(token);
          return `${id}.${token}.sig`;
        },
      } as unknown as import('./ticket-qr.service').TicketQrService,
      {} as unknown as import('../../notifications/notifications.service').NotificationsService,
      {} as never,
    );
    return { service, built };
  }

  const accepted = transferRow({
    id: 'tr-1',
    status: 'accepted',
    senderId: 'u-1',
    recipientId: 'u-2',
  });

  it('serves the owner the credential plus a signed scan payload', async () => {
    const { service, built } = detailService(detailRow());

    const detail = await service.getTicketDetail('t-1', 'u-1');

    expect(detail.viewerRole).toBe('owner');
    expect(detail.qrToken).toBe('raw-token');
    expect(detail.qrCode).toBe('t-1.raw-token.sig');
    expect(built).toEqual(['raw-token']);
  });

  it('lets the settled sender reopen their own history without a credential', async () => {
    // Ownership moved: the row belongs to the recipient, yet the sender must
    // still be able to open the ticket from Past Tickets.
    const { service, built } = detailService(
      detailRow({ ownerId: 'u-2', transfers: [accepted] }),
    );

    const detail = await service.getTicketDetail('t-1', 'u-1');

    expect(detail.viewerRole).toBe('sender');
    expect(detail.qrToken).toBeNull();
    expect(detail.qrCode).toBeUndefined();
    expect(detail.transferredAway).toEqual({
      id: 'tr-1',
      recipient: {
        id: 'u-2',
        name: 'Nguyen Van B',
        email: 'b@example.com',
        avatarUrl: null,
      },
      amount: 150000,
      transferredAt: '2026-10-11T11:20:00.000Z',
    });
    // No signed payload is minted for a ticket the viewer no longer holds.
    expect(built).toHaveLength(0);
  });

  it('serves the recipient of an open offer but not the credential', async () => {
    const { service } = detailService(
      detailRow({
        transfers: [
          transferRow({
            id: 'tr-2',
            status: 'awaiting_payment',
            senderId: 'u-1',
            recipientId: 'u-3',
          }),
        ],
      }),
    );

    const detail = await service.getTicketDetail('t-1', 'u-3');

    expect(detail.viewerRole).toBe('recipient');
    expect(detail.qrToken).toBeNull();
    expect(detail.incomingTransfer?.id).toBe('tr-2');
  });

  it('hides the ticket from everyone else behind the same 404', async () => {
    const { service } = detailService(
      detailRow({ ownerId: 'u-2', transfers: [accepted] }),
    );

    // u-9 was never on either side of the deal.
    await expect(service.getTicketDetail('t-1', 'u-9')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('does not treat an accepted row as an open offer', async () => {
    // The viewer was the recipient, then transferred it away themselves: the
    // accepted row must not make the new sender look like a pending recipient.
    const { service } = detailService(
      detailRow({
        ownerId: 'u-3',
        transfers: [
          accepted,
          transferRow({
            id: 'tr-2',
            status: 'accepted',
            senderId: 'u-2',
            recipientId: 'u-3',
          }),
        ],
      }),
    );

    await expect(service.getTicketDetail('t-1', 'u-2')).resolves.toMatchObject({
      viewerRole: 'sender',
      incomingTransfer: null,
    });
  });

  it('shows each side of a settled deal only the refunds on the charge they paid', async () => {
    // u-1 booked and paid `pay-b1`; u-2 received the ticket and paid `pay-t1`.
    // Each payment carries a refund — neither viewer may see the other's.
    const row = detailRow({
      ownerId: 'u-2',
      transfers: [
        transferRow({
          id: 'tr-1',
          status: 'accepted',
          senderId: 'u-1',
          recipientId: 'u-2',
          settledPaymentId: 'pay-t1',
        }),
      ],
      payments: [
        detailPayment({
          id: 'pay-b1',
          refunds: [detailRefund({ id: 'r-booking', paymentId: 'pay-b1' })],
        }),
        detailPayment({
          id: 'pay-t1',
          kind: 'transfer',
          transferId: 'tr-1',
          method: 'vnpay',
          refunds: [detailRefund({ id: 'r-transfer', paymentId: 'pay-t1' })],
        }),
      ],
    });
    const { service } = detailService(row);

    const sender = await service.getTicketDetail('t-1', 'u-1');
    expect(sender.refunds.map((refund) => refund.id)).toEqual(['r-booking']);

    const recipient = await service.getTicketDetail('t-1', 'u-2');
    expect(recipient.refunds.map((refund) => refund.id)).toEqual([
      'r-transfer',
    ]);
  });

  it('keeps an owner’s booking-charge refunds visible when no transfer exists', async () => {
    const row = detailRow({
      payments: [
        detailPayment({
          id: 'pay-b1',
          refunds: [detailRefund({ id: 'r-booking', paymentId: 'pay-b1' })],
        }),
      ],
    });
    const { service } = detailService(row);

    const detail = await service.getTicketDetail('t-1', 'u-1');

    expect(detail.refunds.map((refund) => refund.id)).toEqual(['r-booking']);
  });

  it('still shows the recipient their own refund after they cancel the ticket', async () => {
    // The recipient cancelled the received ticket: the refund targets THEIR
    // transfer charge, so it must stay visible to them (by design).
    const row = detailRow({
      ownerId: 'u-2',
      status: 'refunded',
      transfers: [
        transferRow({
          id: 'tr-1',
          status: 'accepted',
          senderId: 'u-1',
          recipientId: 'u-2',
          settledPaymentId: 'pay-t1',
        }),
      ],
      payments: [
        detailPayment({
          id: 'pay-b1',
          refunds: [detailRefund({ id: 'r-booking', paymentId: 'pay-b1' })],
        }),
        detailPayment({
          id: 'pay-t1',
          kind: 'transfer',
          transferId: 'tr-1',
          method: 'vnpay',
          refunds: [
            detailRefund({
              id: 'r-transfer',
              paymentId: 'pay-t1',
              status: 'pending',
            }),
          ],
        }),
      ],
    });
    const { service } = detailService(row);

    const recipient = await service.getTicketDetail('t-1', 'u-2');
    expect(recipient.refunds.map((refund) => refund.id)).toEqual([
      'r-transfer',
    ]);
    expect(recipient.refunds[0].status).toBe('pending');
  });
});
