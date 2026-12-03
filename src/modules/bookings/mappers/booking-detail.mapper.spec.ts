import type { Prisma } from 'src/generated/prisma/client';
import { BookingWithDetail, toBookingDetail } from './booking-detail.mapper';

/**
 * Stand-in for Prisma's `Decimal`. The mapper only ever does `Number(money)`,
 * which needs nothing but `valueOf` — importing the real client would pull the
 * whole generator runtime into a test that is meant to stay pure.
 */
const decimal = (value: string) =>
  ({ valueOf: () => Number(value) }) as unknown as Prisma.Decimal;

/** A booking row as loaded by `BOOKING_DETAIL_INCLUDE`. */
function booking(
  overrides: Partial<BookingWithDetail> = {},
): BookingWithDetail {
  const base = {
    id: 'booking-1',
    userId: 'user-1',
    status: 'paid',
    totalPrice: decimal('150000'),
    createdAt: new Date('2026-10-10T10:00:00.000Z'),
    expiresAt: new Date('2026-10-10T10:10:00.000Z'),
    contactName: 'Nguyen Van A',
    contactEmail: 'a@example.com',
    contactPhone: '0900000000',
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
        price: decimal('100000'),
        seat: {
          id: 'seat-1',
          rowLabel: 'A',
          seatNumber: 1,
          seatType: { name: 'Standard' },
        },
      },
      {
        price: decimal('50000'),
        seat: {
          id: 'seat-2',
          rowLabel: 'I',
          seatNumber: 2,
          seatType: { name: 'SweetBox' },
        },
      },
    ],
    combos: [
      {
        quantity: 2,
        price: decimal('60000'),
        combo: { id: 'combo-1', name: 'Combo 1' },
      },
    ],
    foods: [
      {
        quantity: 1,
        price: decimal('40000'),
        foodItem: { id: 'food-1', name: 'Popcorn' },
      },
    ],
    showtime: {
      id: 'showtime-1',
      roomId: 'room-1',
      date: new Date('2026-10-11T00:00:00.000Z'),
      startTime: new Date('2026-10-11T19:30:00.000Z'),
      endTime: new Date('2026-10-11T21:45:00.000Z'),
      format: { name: '2D' },
      movie: {
        id: 'movie-1',
        title: 'Galactic Dawn',
        slug: 'galactic-dawn',
        posterUrl: null,
        duration: 128,
        ageRating: null,
      },
      room: {
        id: 'room-1',
        name: 'Room 1',
        cinema: { id: 'cinema-1', name: 'Cinema 1', address: 'Hanoi' },
      },
    },
  };

  return { ...base, ...overrides } as BookingWithDetail;
}

describe('toBookingDetail', () => {
  it('maps the full booking shape', () => {
    const result = toBookingDetail(booking(), new Map());

    expect(result.id).toBe('booking-1');
    expect(result.status).toBe('paid');
    expect(result.totalPrice).toBe(150000);
    expect(result.createdAt).toBe('2026-10-10T10:00:00.000Z');
    expect(result.expiresAt).toBe('2026-10-10T10:10:00.000Z');
    expect(result.transactionRef).toBe('PS-123');
    expect(result.payment).toEqual({
      method: 'vnpay',
      status: 'success',
      reason: null,
    });
  });

  it('formats showtime date and local times (contract §4.11)', () => {
    const result = toBookingDetail(booking(), new Map());

    expect(result.showtime.date).toBe('2026-10-11');
    expect(result.showtime.startTime).toBe('19:30');
    expect(result.showtime.endTime).toBe('21:45');
    expect(result.showtime.format).toBe('2D');
    expect(result.showtime.movie.title).toBe('Galactic Dawn');
    expect(result.showtime.cinema.name).toBe('Cinema 1');
    expect(result.showtime.room.name).toBe('Room 1');
  });

  it('maps every seat with a Decimal price → number', () => {
    const result = toBookingDetail(booking(), new Map());

    expect(result.seats).toEqual([
      { id: 'seat-1', label: 'A1', type: 'Standard', price: 100000 },
      { id: 'seat-2', label: 'I2', type: 'SweetBox', price: 50000 },
    ]);
  });

  it('uses the SweetBox segment index to build a pair label', () => {
    const segments = new Map([['I-2', { segmentStart: 1, segmentEnd: 2 }]]);

    const result = toBookingDetail(booking(), segments);

    expect(result.seats[1].label).toBe('I(1-2)');
    // outside the segment, the plain label survives
    expect(result.seats[0].label).toBe('A1');
  });

  it('maps combos and foods with quantity and money conversion', () => {
    const result = toBookingDetail(booking(), new Map());

    expect(result.combos).toEqual([
      { id: 'combo-1', name: 'Combo 1', quantity: 2, price: 60000 },
    ]);
    expect(result.foods).toEqual([
      { id: 'food-1', name: 'Popcorn', quantity: 1, price: 40000 },
    ]);
  });

  it('maps the contact block when present', () => {
    const result = toBookingDetail(booking(), new Map());

    expect(result.contact).toEqual({
      name: 'Nguyen Van A',
      email: 'a@example.com',
      phone: '0900000000',
    });
  });

  it('falls back to null for an absent payment, expiry and contact', () => {
    const result = toBookingDetail(
      booking({
        expiresAt: null,
        payments: [],
        contactName: null,
        contactEmail: null,
        contactPhone: null,
      }),
      new Map(),
    );

    expect(result.expiresAt).toBeNull();
    expect(result.payment).toBeNull();
    expect(result.transactionRef).toBeNull();
    expect(result.contact).toBeNull();
  });

  it('maps refunds across every payment, newest first, with the charge’s method', () => {
    const paymentRow = (
      overrides: Record<string, unknown>,
    ): BookingWithDetail['payments'][number] => ({
      id: 'pay-x',
      bookingId: 'booking-1',
      transferId: null,
      method: 'simulated',
      amount: decimal('100000'),
      status: 'success',
      reason: null,
      transactionRef: null,
      kind: 'booking',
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
      createdAt: new Date('2026-10-11T00:00:00.000Z'),
      updatedAt: new Date('2026-10-11T00:00:00.000Z'),
      refunds: [],
      ...overrides,
    });

    const result = toBookingDetail(
      booking({
        payments: [
          paymentRow({
            id: 'pay-transfer',
            kind: 'transfer',
            transferId: 'tr-1',
            method: 'simulated',
            transactionRef: 'PS-T1',
            refunds: [
              {
                id: 'r-new',
                paymentId: 'pay-transfer',
                amount: decimal('80000'),
                status: 'succeeded',
                reason: 'transfer_settlement',
                providerRequestId: 'req-1',
                providerRefundId: 'RF-2',
                rawPayload: null,
                failureReason: null,
                attempts: 1,
                claimToken: null,
                createdAt: new Date('2026-10-12T00:00:00.000Z'),
                updatedAt: new Date('2026-10-12T00:05:00.000Z'),
                completedAt: new Date('2026-10-12T00:05:00.000Z'),
              },
            ],
          }),
          paymentRow({
            id: 'pay-1',
            method: 'vnpay',
            transactionRef: 'PS-123',
            refunds: [
              {
                id: 'r-old',
                paymentId: 'pay-1',
                amount: decimal('150000'),
                status: 'pending',
                reason: 'user_cancelled',
                providerRequestId: 'req-2',
                providerRefundId: null,
                rawPayload: null,
                failureReason: null,
                attempts: 0,
                claimToken: null,
                createdAt: new Date('2026-10-11T00:00:00.000Z'),
                updatedAt: new Date('2026-10-11T00:00:00.000Z'),
                completedAt: null,
              },
            ],
          }),
        ],
      }),
      new Map(),
    );

    // The `payment` block still reports the booking charge, not the newer
    // transfer charge — while `refunds` covers both payments' attempts.
    expect(result.payment?.method).toBe('vnpay');
    expect(result.refunds).toEqual([
      {
        id: 'r-new',
        amount: 80000,
        status: 'succeeded',
        method: 'simulated',
        reason: 'transfer_settlement',
        providerRefundId: 'RF-2',
        createdAt: '2026-10-12T00:00:00.000Z',
        completedAt: '2026-10-12T00:05:00.000Z',
      },
      {
        id: 'r-old',
        amount: 150000,
        status: 'pending',
        method: 'vnpay',
        reason: 'user_cancelled',
        providerRefundId: null,
        createdAt: '2026-10-11T00:00:00.000Z',
        completedAt: null,
      },
    ]);
  });

  it('scopes refunds to the payments the caller passes', () => {
    const refund = {
      id: 'r-1',
      amount: decimal('1000'),
      status: 'succeeded',
      reason: null,
      providerRefundId: null,
      createdAt: new Date('2026-10-11T00:00:00.000Z'),
      completedAt: null,
    };
    const payments = [
      {
        id: 'pay-booking',
        kind: 'booking',
        method: 'vnpay',
        status: 'success',
        reason: null,
        transactionRef: 'PS-1',
        refunds: [refund],
      },
      {
        id: 'pay-transfer',
        kind: 'transfer',
        method: 'simulated',
        status: 'success',
        reason: null,
        transactionRef: 'PS-T1',
        refunds: [
          {
            ...refund,
            id: 'r-2',
            createdAt: new Date('2026-10-12T00:00:00.000Z'),
          },
        ],
      },
    ] as unknown as BookingWithDetail['payments'];

    const scoped = toBookingDetail(
      booking({ payments }),
      new Map(),
      payments.filter((payment) => payment.kind !== 'transfer'),
    );
    const full = toBookingDetail(booking({ payments }), new Map());

    expect(scoped.refunds.map((row) => row.id)).toEqual(['r-1']);
    expect(full.refunds.map((row) => row.id)).toEqual(['r-2', 'r-1']);
  });

  it('defaults blank optional movie fields to null', () => {
    const result = toBookingDetail(booking(), new Map());

    expect(result.showtime.movie.posterUrl).toBeNull();
    expect(result.showtime.movie.ageRating).toBeNull();
    expect(result.showtime.movie.duration).toBe(128);
  });
});
