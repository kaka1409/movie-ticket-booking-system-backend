import { toCheckinResult, type TicketWithCheckin } from './checkin.mapper';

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
    format: { name: '2D' },
    movie: { title: 'Test Movie' },
    room: {
      id: 'room-1',
      name: 'Room 3',
      cinema: { name: 'PrimeSeat Landmark' },
    },
  };
}

function ticket(overrides: Record<string, unknown> = {}): TicketWithCheckin {
  return {
    id: 't-1',
    bookingId: 'b-1',
    ownerId: 'u-1',
    qrToken: 'tok-1',
    status: 'active',
    issuedAt: new Date('2026-10-10T10:00:00Z'),
    usedAt: null,
    revokedAt: null,
    updatedAt: new Date('2026-10-10T10:00:00Z'),
    owner: { fullname: 'Nguyen Van A' },
    booking: {
      id: 'b-1',
      showtime: showtime(),
      seats: [
        {
          id: 'bs-1',
          bookingId: 'b-1',
          seatId: 'seat-7',
          seat: { rowLabel: 'H', seatNumber: 7 },
        },
        {
          id: 'bs-2',
          bookingId: 'b-1',
          seatId: 'seat-8',
          seat: { rowLabel: 'H', seatNumber: 8 },
        },
        {
          id: 'bs-3',
          bookingId: 'b-1',
          seatId: 'seat-9',
          seat: { rowLabel: 'A', seatNumber: 1 },
        },
      ],
    },
    ...overrides,
  } as unknown as TicketWithCheckin;
}

describe('toCheckinResult', () => {
  it('shapes the gate payload and merges sweetbox pairs', () => {
    const segments = new Map([
      ['H-7', { segmentStart: 7, segmentEnd: 8 }],
      ['H-8', { segmentStart: 7, segmentEnd: 8 }],
    ]);
    const usedAt = new Date('2026-10-20T12:34:56Z');

    const result = toCheckinResult(ticket(), segments, usedAt);

    expect(result).toEqual({
      ticketId: 't-1',
      bookingId: 'b-1',
      status: 'used',
      usedAt: '2026-10-20T12:34:56.000Z',
      ownerName: 'Nguyen Van A',
      movieTitle: 'Test Movie',
      cinemaName: 'PrimeSeat Landmark',
      roomName: 'Room 3',
      format: '2D',
      date: '2026-10-20',
      startTime: '19:00',
      endTime: '21:00',
      seatLabels: ['H(7-8)', 'H(7-8)', 'A1'],
    });
  });
});
