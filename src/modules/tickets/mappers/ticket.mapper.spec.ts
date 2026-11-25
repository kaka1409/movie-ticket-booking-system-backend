import type { Prisma } from 'src/generated/prisma/client';
import { wallClockTime } from 'src/common/utils/showtime-fixture';
import {
  TicketWithDetail,
  toTicketDetail,
  toTicketSummary,
} from './ticket.mapper';

/** Prisma.Decimal stand-in — the mapper only ever calls Number() on it. */
function dec(value: number): Prisma.Decimal {
  return { valueOf: () => value } as unknown as Prisma.Decimal;
}

function showtime() {
  return {
    id: 'st-1',
    movieId: 'm-1',
    roomId: 'room-1',
    date: new Date('2026-10-20T00:00:00Z'),
    // Wall clock in the UTC fields: that is how a `time` column decodes.
    startTime: wallClockTime(19, 0),
    endTime: wallClockTime(21, 0),
    format: { name: '2D' },
    createdAt: new Date(),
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
      cinema: { id: 'c-1', name: 'PrimeSeat', address: 'Hanoi' },
    },
  };
}

function booking(overrides = {}) {
  return {
    id: 'b-1',
    userId: 'u-1',
    showtimeId: 'st-1',
    status: 'paid',
    totalPrice: dec(150000),
    contactName: 'Nguyen Van A',
    contactPhone: '0900000000',
    contactEmail: 'a@example.com',
    expiresAt: null,
    createdAt: new Date('2026-10-11T10:00:00Z'),
    updatedAt: new Date('2026-10-11T10:00:00Z'),
    payments: [
      {
        id: 'pay-1',
        kind: 'booking',
        method: 'vnpay',
        status: 'success',
        reason: null,
        transactionRef: 'PS-123',
        refunds: [],
      },
    ],
    seats: [
      {
        seat: {
          id: 'seat-1',
          rowLabel: 'A',
          seatNumber: 1,
          seatType: { name: 'Standard' },
        },
        price: dec(75000),
      },
      {
        seat: {
          id: 'seat-2',
          rowLabel: 'A',
          seatNumber: 2,
          seatType: { name: 'Standard' },
        },
        price: dec(75000),
      },
    ],
    combos: [],
    foods: [],
    showtime: showtime(),
    ...overrides,
  };
}

function ticket(overrides = {}): TicketWithDetail {
  return {
    id: 't-1',
    bookingId: 'b-1',
    ownerId: 'u-1',
    qrToken: 'raw-token',
    status: 'active',
    issuedAt: new Date('2026-10-11T10:05:00Z'),
    usedAt: null,
    revokedAt: null,
    booking: booking(),
    transfers: [],
    ...overrides,
  } as unknown as TicketWithDetail;
}

describe('ticket.mapper', () => {
  it('extends the booking detail with the entitlement half', () => {
    const result = toTicketDetail(ticket(), new Map(), 'u-1');

    expect(result.ticketId).toBe('t-1');
    expect(result.ticketStatus).toBe('active');
    expect(result.viewerRole).toBe('owner');
    expect(result.qrToken).toBe('raw-token');
    expect(result.pendingTransfer).toBeNull();
    expect(result.incomingTransfer).toBeNull();
    expect(result.transferredAway).toBeNull();
    expect(result.id).toBe('b-1');
    expect(result.totalPrice).toBe(150000);
    expect(result.seats).toHaveLength(2);
    expect(result.showtime.movie.title).toBe('Test Movie');
  });

  it('maps the open transfer when one exists', () => {
    const result = toTicketDetail(
      ticket({
        transfers: [
          {
            id: 'tr-1',
            status: 'pending',
            recipientId: 'u-2',
            recipient: {
              id: 'u-2',
              fullname: 'Nguyen Van B',
              email: 'b@example.com',
              avatarUrl: null,
            },
            // Frozen at creation: the whole ticket, seats + snacks.
            amount: dec(150000),
            paymentExpiresAt: null,
            createdAt: new Date('2026-10-11T11:00:00Z'),
          },
        ],
      }),
      new Map(),
      'u-1',
    );

    expect(result.viewerRole).toBe('owner');
    expect(result.incomingTransfer).toBeNull();
    expect(result.pendingTransfer).toEqual({
      id: 'tr-1',
      status: 'pending',
      recipientId: 'u-2',
      recipient: {
        id: 'u-2',
        name: 'Nguyen Van B',
        email: 'b@example.com',
        avatarUrl: null,
      },
      amount: 150000,
      paymentExpiresAt: null,
      createdAt: '2026-10-11T11:00:00.000Z',
    });
  });

  it('carries the payment deadline once the recipient accepted', () => {
    const result = toTicketDetail(
      ticket({
        transfers: [
          {
            id: 'tr-1',
            status: 'awaiting_payment',
            recipientId: 'u-2',
            recipient: {
              id: 'u-2',
              fullname: 'Nguyen Van B',
              email: 'b@example.com',
              avatarUrl: null,
            },
            amount: dec(150000),
            paymentExpiresAt: new Date('2026-10-11T11:15:00Z'),
            createdAt: new Date('2026-10-11T11:00:00Z'),
          },
        ],
      }),
      new Map(),
      'u-1',
    );

    // The sender keeps the ticket while the money is in flight, but the QR is
    // revoked, so the panel has to explain the wait instead of showing a QR.
    expect(result.pendingTransfer?.status).toBe('awaiting_payment');
    expect(result.pendingTransfer?.paymentExpiresAt).toBe(
      '2026-10-11T11:15:00.000Z',
    );
  });

  it('shapes the recipient view without leaking the credential', () => {
    const result = toTicketDetail(
      ticket({
        transfers: [
          {
            id: 'tr-1',
            status: 'pending',
            senderId: 'u-1',
            recipientId: 'u-2',
            sender: {
              id: 'u-1',
              fullname: 'Nguyen Van A',
              email: 'a@example.com',
              avatarUrl: null,
            },
            recipient: {
              id: 'u-2',
              fullname: 'Nguyen Van B',
              email: 'b@example.com',
              avatarUrl: null,
            },
            amount: dec(150000),
            paymentExpiresAt: null,
            createdAt: new Date('2026-10-11T11:00:00Z'),
          },
        ],
      }),
      new Map(),
      'u-2',
    );

    expect(result.viewerRole).toBe('recipient');
    // The recipient does not own the ticket yet — no QR credential.
    expect(result.qrToken).toBeNull();
    expect(result.pendingTransfer).toBeNull();
    expect(result.incomingTransfer).toEqual({
      id: 'tr-1',
      status: 'pending',
      sender: {
        id: 'u-1',
        name: 'Nguyen Van A',
        email: 'a@example.com',
        avatarUrl: null,
      },
      amount: 150000,
      paymentExpiresAt: null,
      createdAt: '2026-10-11T11:00:00.000Z',
    });
  });

  it('shapes the settled sender view around where the ticket went', () => {
    const result = toTicketDetail(
      ticket({
        // Ownership already moved: the row belongs to the recipient now.
        ownerId: 'u-2',
        qrToken: 'recipient-token',
        transfers: [
          {
            id: 'tr-1',
            status: 'accepted',
            senderId: 'u-1',
            recipientId: 'u-2',
            sender: {
              id: 'u-1',
              fullname: 'Nguyen Van A',
              email: 'a@example.com',
              avatarUrl: null,
            },
            recipient: {
              id: 'u-2',
              fullname: 'Nguyen Van B',
              email: 'b@example.com',
              avatarUrl: null,
            },
            amount: dec(150000),
            paymentExpiresAt: null,
            createdAt: new Date('2026-10-11T11:00:00Z'),
            // The settle write is the last one an accepted row ever takes.
            updatedAt: new Date('2026-10-11T11:20:00Z'),
          },
        ],
      }),
      new Map(),
      'u-1',
    );

    expect(result.viewerRole).toBe('sender');
    // Not theirs any more — the credential never comes back.
    expect(result.qrToken).toBeNull();
    expect(result.pendingTransfer).toBeNull();
    expect(result.incomingTransfer).toBeNull();
    expect(result.transferredAway).toEqual({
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
  });

  it('never shows the settled sender the new owner’s open deal', () => {
    // The recipient re-listed the ticket; that offer is between them and a
    // third party, so the sender's view must stay a closed history page.
    const result = toTicketDetail(
      ticket({
        ownerId: 'u-2',
        transfers: [
          {
            id: 'tr-2',
            status: 'pending',
            senderId: 'u-2',
            recipientId: 'u-3',
            sender: {
              id: 'u-2',
              fullname: 'Nguyen Van B',
              email: 'b@example.com',
              avatarUrl: null,
            },
            recipient: {
              id: 'u-3',
              fullname: 'Nguyen Van C',
              email: 'c@example.com',
              avatarUrl: null,
            },
            amount: dec(150000),
            paymentExpiresAt: null,
            createdAt: new Date('2026-10-12T09:00:00Z'),
          },
          {
            id: 'tr-1',
            status: 'accepted',
            senderId: 'u-1',
            recipientId: 'u-2',
            sender: {
              id: 'u-1',
              fullname: 'Nguyen Van A',
              email: 'a@example.com',
              avatarUrl: null,
            },
            recipient: {
              id: 'u-2',
              fullname: 'Nguyen Van B',
              email: 'b@example.com',
              avatarUrl: null,
            },
            amount: dec(150000),
            paymentExpiresAt: null,
            createdAt: new Date('2026-10-11T11:00:00Z'),
            updatedAt: new Date('2026-10-11T11:20:00Z'),
          },
        ],
      }),
      new Map(),
      'u-1',
    );

    expect(result.viewerRole).toBe('sender');
    expect(result.incomingTransfer).toBeNull();
    expect(result.transferredAway?.id).toBe('tr-1');
  });

  it('keeps the accepted deal off the new owner’s own view', () => {
    const result = toTicketDetail(
      ticket({
        ownerId: 'u-2',
        transfers: [
          {
            id: 'tr-1',
            status: 'accepted',
            senderId: 'u-1',
            recipientId: 'u-2',
            sender: {
              id: 'u-1',
              fullname: 'Nguyen Van A',
              email: 'a@example.com',
              avatarUrl: null,
            },
            recipient: {
              id: 'u-2',
              fullname: 'Nguyen Van B',
              email: 'b@example.com',
              avatarUrl: null,
            },
            amount: dec(150000),
            paymentExpiresAt: null,
            createdAt: new Date('2026-10-11T11:00:00Z'),
            updatedAt: new Date('2026-10-11T11:20:00Z'),
          },
        ],
      }),
      new Map(),
      'u-2',
    );

    // The recipient is the owner now: full owner view, no provenance block.
    expect(result.viewerRole).toBe('owner');
    expect(result.qrToken).toBe('raw-token');
    expect(result.pendingTransfer).toBeNull();
    expect(result.transferredAway).toBeNull();
  });

  it('withholds the credential once the ticket is no longer usable', () => {
    // Refunded: nothing scannable is left, so the owner must not get a QR.
    const refunded = toTicketDetail(
      ticket({ status: 'refunded' }),
      new Map(),
      'u-1',
    );
    expect(refunded.viewerRole).toBe('owner');
    expect(refunded.qrToken).toBeNull();

    // Mid-transfer: the open transfer revoked the QR; it comes back on cancel.
    const midTransfer = toTicketDetail(
      ticket({
        revokedAt: new Date('2026-10-11T11:00:00Z'),
        transfers: [
          {
            id: 'tr-1',
            status: 'awaiting_payment',
            recipientId: 'u-2',
            recipient: {
              id: 'u-2',
              fullname: 'Nguyen Van B',
              email: 'b@example.com',
              avatarUrl: null,
            },
            amount: dec(150000),
            paymentExpiresAt: new Date('2026-10-11T11:15:00Z'),
            createdAt: new Date('2026-10-11T11:00:00Z'),
          },
        ],
      }),
      new Map(),
      'u-1',
    );
    expect(midTransfer.qrToken).toBeNull();
    // The owner still sees where the ticket went.
    expect(midTransfer.pendingTransfer?.id).toBe('tr-1');
    expect(midTransfer.pendingTransfer?.status).toBe('awaiting_payment');
  });

  it('summarises a ticket for list cards', () => {
    // TicketWithDetail is a supertype of the summary shape (extra booking
    // relations are simply ignored), so the same fixture covers both.
    const summary = toTicketSummary(ticket(), new Map(), 'u-1');

    expect(summary).toEqual({
      ticketId: 't-1',
      bookingId: 'b-1',
      ticketStatus: 'active',
      movieTitle: 'Test Movie',
      movieSlug: 'test-movie',
      posterUrl: null,
      cinemaName: 'PrimeSeat',
      roomName: 'Room 1',
      showtimeDate: '2026-10-20',
      showtimeStart: '19:00',
      showtimeEnd: '21:00',
      format: '2D',
      seatLabels: ['A1', 'A2'],
      seatCount: 2,
      totalPrice: 150000,
      pendingTransfer: null,
      transfer: null,
      refundStatus: null,
      refundAmount: null,
      obligation: null,
    });
  });

  it('carries the open transfer as card badge data', () => {
    const summary = toTicketSummary(
      ticket({
        transfers: [
          {
            id: 'tr-1',
            status: 'pending',
            senderId: 'u-1',
            recipientId: 'u-2',
            sender: { fullname: 'Nguyen Van A' },
            recipient: { fullname: 'Nguyen Van B' },
          },
        ],
      }),
      new Map(),
      'u-1',
    );

    // Only the badge fields leave the mapper — no recipient email/avatar and
    // no seat detail on a list payload.
    expect(summary.pendingTransfer).toEqual({
      id: 'tr-1',
      recipientName: 'Nguyen Van B',
    });
    // A pending row is not settled provenance.
    expect(summary.transfer).toBeNull();
  });

  it('names where a transferred ticket went, from the sender side', () => {
    const summary = toTicketSummary(
      ticket({
        // Ownership already moved to u-2, so the row only reaches u-1's past
        // list through the settled transfer.
        ownerId: 'u-2',
        transfers: [
          {
            id: 'tr-1',
            status: 'accepted',
            senderId: 'u-1',
            recipientId: 'u-2',
            sender: { fullname: 'Nguyen Van A' },
            recipient: { fullname: 'Nguyen Van B' },
          },
          // The new owner put the ticket back in flight — not the sender's badge.
          {
            id: 'tr-2',
            status: 'pending',
            senderId: 'u-2',
            recipientId: 'u-3',
            sender: { fullname: 'Nguyen Van B' },
            recipient: { fullname: 'Nguyen Van C' },
          },
        ],
      }),
      new Map(),
      'u-1',
    );

    expect(summary.pendingTransfer).toBeNull();
    expect(summary.transfer).toEqual({
      direction: 'sent',
      counterpartyName: 'Nguyen Van B',
    });
  });

  it('names where a ticket came from, from the recipient side', () => {
    const summary = toTicketSummary(
      ticket({
        transfers: [
          {
            id: 'tr-1',
            status: 'accepted',
            senderId: 'u-2',
            recipientId: 'u-1',
            sender: { fullname: 'Nguyen Van B' },
            recipient: { fullname: 'Nguyen Van A' },
          },
        ],
      }),
      new Map(),
      'u-1',
    );

    expect(summary.transfer).toEqual({
      direction: 'received',
      counterpartyName: 'Nguyen Van B',
    });
  });

  it('ignores a settled transfer between two other people', () => {
    const summary = toTicketSummary(
      ticket({
        transfers: [
          {
            id: 'tr-1',
            status: 'accepted',
            senderId: 'u-2',
            recipientId: 'u-3',
            sender: { fullname: 'Nguyen Van B' },
            recipient: { fullname: 'Nguyen Van C' },
          },
        ],
      }),
      new Map(),
      'u-1',
    );

    expect(summary.transfer).toBeNull();
  });
});
