import type { Prisma } from 'src/generated/prisma/client';
import {
  TicketWithDetail,
  getShowtimeEnd,
  getShowtimeStart,
  toTicketDetail,
  toTicketSummary,
} from '../mappers/ticket.mapper';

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
    // Local construction — formatTime reads local hours, so UTC-string
    // fixtures would shift by the machine timezone (e.g. +7 → 02:00).
    startTime: new Date(1970, 0, 1, 19, 0),
    endTime: new Date(1970, 0, 1, 21, 0),
    format: '2D',
    createdAt: new Date(),
    movie: {
      id: 'm-1',
      title: 'Test Movie',
      slug: 'test-movie',
      posterUrl: null,
      duration: 120,
      ageRating: 'P',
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
        method: 'vnpay',
        status: 'success',
        reason: null,
        transactionRef: 'PS-123',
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
    const result = toTicketDetail(ticket(), new Map());

    expect(result.ticketId).toBe('t-1');
    expect(result.ticketStatus).toBe('active');
    expect(result.qrToken).toBe('raw-token');
    expect(result.pendingTransfer).toBeNull();
    // Booking half delegated untouched.
    expect(result.id).toBe('b-1');
    expect(result.totalPrice).toBe(150000);
    expect(result.seats).toHaveLength(2);
    expect(result.showtime.movie.title).toBe('Test Movie');
  });

  it('maps the pending transfer when one exists', () => {
    const result = toTicketDetail(
      ticket({
        transfers: [
          {
            id: 'tr-1',
            recipientId: 'u-2',
            transferredSeats: ['seat-1'],
            transferSnacks: true,
            createdAt: new Date('2026-10-11T11:00:00Z'),
          },
        ],
      }),
      new Map(),
    );

    expect(result.pendingTransfer).toEqual({
      id: 'tr-1',
      recipientId: 'u-2',
      seatIds: ['seat-1'],
      transferSnacks: true,
      createdAt: '2026-10-11T11:00:00.000Z',
    });
  });

  it('summarises a ticket for list cards', () => {
    // TicketWithDetail is a supertype of the summary shape (extra booking
    // relations are simply ignored), so the same fixture covers both.
    const summary = toTicketSummary(ticket(), new Map());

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
    });
  });

  it('combines date + clock time into real timestamps', () => {
    const st = showtime();

    // 2026-10-20 19:00 and 21:00 local — the date part must survive.
    expect(getShowtimeStart(st).getFullYear()).toBe(2026);
    expect(getShowtimeStart(st).getHours()).toBe(19);
    expect(getShowtimeEnd(st).getHours()).toBe(21);
    expect(getShowtimeEnd(st).getTime()).toBeGreaterThan(
      getShowtimeStart(st).getTime(),
    );
  });
});
