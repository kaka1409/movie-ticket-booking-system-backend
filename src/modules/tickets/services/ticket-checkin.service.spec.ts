import { HttpStatus, NotFoundException } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { formatTime } from 'src/common/utils/format-time';
import { showtimeStartingInMinutes } from 'src/common/utils/showtime-fixture';
import { TicketCheckinService } from './ticket-checkin.service';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load under
// jest — every collaborator is injected as a fake here, so mock the modules away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('../../seats/services/seats.service', () => ({
  SeatsService: class SeatsService {},
}));

/** Showtime whose start is `startOffsetMinutes` from now (negative = started). */
function showtimeAt(startOffsetMinutes: number) {
  return showtimeStartingInMinutes(startOffsetMinutes);
}

function showtime(overrides: Record<string, unknown> = {}) {
  return {
    ...showtimeAt(-15),
    id: 'st-1',
    roomId: 'room-1',
    movie: { title: 'Dune: Part Two' },
    format: { name: '2D' },
    room: {
      id: 'room-1',
      name: 'Room 3',
      nameVi: null,
      cinema: { name: 'PrimeSeat Landmark' },
    },
    ...overrides,
  };
}

function ticket(overrides: Record<string, unknown> = {}) {
  return {
    id: 't-1',
    bookingId: 'b-1',
    qrToken: 'tok-1',
    status: 'active',
    usedAt: null,
    revokedAt: null,
    owner: { fullname: 'Nguyen Van A' },
    booking: {
      id: 'b-1',
      status: 'paid',
      showtime: showtime(),
      seats: [
        { seat: { rowLabel: 'H', seatNumber: 7 } },
        { seat: { rowLabel: 'H', seatNumber: 8 } },
      ],
    },
    ...overrides,
  };
}

function harness(
  options: {
    current?: unknown;
    verify?: { ticketId: string; qrToken: string } | null;
    markCount?: number;
    reRead?: unknown;
    checkinWindowBypass?: boolean;
  } = {},
) {
  const markCalls: { ticketId: string; usedAt: Date }[] = [];
  const reads: string[] = [];
  let readCount = 0;

  const repository = {
    getTicketForCheckin: (ticketId: string): Promise<unknown> => {
      reads.push(ticketId);
      readCount += 1;
      // 2nd read = the post-race re-read.
      const value = readCount === 1 ? options.current : options.reRead;
      return Promise.resolve(value ?? null);
    },
    markTicketUsed: (
      ticketId: string,
      usedAt: Date,
    ): Promise<{ count: number }> => {
      markCalls.push({ ticketId, usedAt });
      return Promise.resolve({ count: options.markCount ?? 1 });
    },
  };
  const qr = {
    verifyQrScanPayload: (): { ticketId: string; qrToken: string } | null =>
      options.verify === undefined
        ? { ticketId: 't-1', qrToken: 'tok-1' }
        : options.verify,
  };
  const seats = {
    loadSweetboxSegments: (): Promise<
      Map<string, { segmentStart: number; segmentEnd: number }>
    > =>
      Promise.resolve(
        new Map([
          ['H-7', { segmentStart: 7, segmentEnd: 8 }],
          ['H-8', { segmentStart: 7, segmentEnd: 8 }],
        ]),
      ),
  };

  const config = {
    get: (key: string) =>
      key === 'CHECKIN_WINDOW_BYPASS' && options.checkinWindowBypass
        ? 'true'
        : undefined,
  };

  const service = new TicketCheckinService(
    repository as unknown as import('../tickets.repository').TicketsRepository,
    qr as unknown as import('./ticket-qr.service').TicketQrService,
    seats as unknown as import('../../seats/services/seats.service').SeatsService,
    config as unknown as import('@nestjs/config').ConfigService,
  );

  return { service, markCalls, reads };
}

async function capture(promise: Promise<unknown>): Promise<AppException> {
  try {
    await promise;
  } catch (error: unknown) {
    return error as AppException;
  }
  throw new Error('expected the promise to reject');
}

describe('TicketCheckinService.checkIn', () => {
  it('marks the ticket used and returns the gate payload', async () => {
    const gateTicket = ticket();
    const { service, markCalls } = harness({ current: gateTicket });

    const result = await service.checkIn('t-1.tok-1.sig', 'staff-1');

    expect(markCalls).toHaveLength(1);
    expect(markCalls[0].ticketId).toBe('t-1');
    expect(markCalls[0].usedAt).toBeInstanceOf(Date);
    expect(result).toEqual({
      ticketId: 't-1',
      bookingId: 'b-1',
      status: 'used',
      usedAt: markCalls[0].usedAt.toISOString(),
      ownerName: 'Nguyen Van A',
      movieTitle: 'Dune: Part Two',
      cinemaName: 'PrimeSeat Landmark',
      roomName: 'Room 3',
      roomNameVi: null,
      format: '2D',
      date: gateTicket.booking.showtime.date.toISOString().slice(0, 10),
      startTime: formatTime(gateTicket.booking.showtime.startTime),
      endTime: formatTime(gateTicket.booking.showtime.endTime),
      seatLabels: ['H(7-8)', 'H(7-8)'],
    });
  });

  it('rejects a payload whose signature does not verify', async () => {
    const { service, reads } = harness({ verify: null });

    const error = await capture(service.checkIn('forged', 'staff-1'));

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.INVALID_QR);
    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(reads).toHaveLength(0);
  });

  it('rejects a valid signature carrying another ticket token', async () => {
    const { service, markCalls } = harness({
      current: ticket(),
      verify: { ticketId: 't-1', qrToken: 'tok-2' },
    });

    const error = await capture(service.checkIn('t-1.tok-2.sig', 'staff-1'));

    expect(error.code).toBe(ERROR_CODES.INVALID_QR);
    expect(markCalls).toHaveLength(0);
  });

  it('rejects an unknown ticket with 404', async () => {
    const { service } = harness({ current: null });

    const error = await capture(service.checkIn('t-1.tok-1.sig', 'staff-1'));

    expect(error).toBeInstanceOf(NotFoundException);
  });

  it('rejects an unpaid booking', async () => {
    const { service } = harness({
      current: ticket({
        booking: { ...ticket().booking, status: 'pending' },
      }),
    });

    const error = await capture(service.checkIn('t-1.tok-1.sig', 'staff-1'));

    expect(error.code).toBe(ERROR_CODES.INVALID_STATE);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('rejects a ticket that was already used and reports when', async () => {
    const usedAt = new Date('2026-10-18T10:00:00Z');
    const { service } = harness({
      current: ticket({ status: 'used', usedAt }),
    });

    const error = await capture(service.checkIn('t-1.tok-1.sig', 'staff-1'));

    expect(error.code).toBe(ERROR_CODES.TICKET_ALREADY_USED);
    expect(error.getResponse()).toMatchObject({
      error: {
        message: expect.stringContaining(usedAt.toISOString()) as string,
      },
    });
  });

  it('rejects an expired ticket', async () => {
    const { service } = harness({ current: ticket({ status: 'expired' }) });

    const error = await capture(service.checkIn('t-1.tok-1.sig', 'staff-1'));

    expect(error.code).toBe(ERROR_CODES.TICKET_EXPIRED);
  });

  it('rejects a refunded or revoked entitlement', async () => {
    const refunded = await capture(
      harness({ current: ticket({ status: 'refunded' }) }).service.checkIn(
        't-1.tok-1.sig',
        'staff-1',
      ),
    );
    expect(refunded.code).toBe(ERROR_CODES.TICKET_NOT_ACTIVE);

    const revoked = await capture(
      harness({ current: ticket({ revokedAt: new Date() }) }).service.checkIn(
        't-1.tok-1.sig',
        'staff-1',
      ),
    );
    expect(revoked.code).toBe(ERROR_CODES.TICKET_NOT_ACTIVE);
  });

  it('rejects a scan before the showtime starts', async () => {
    const { service } = harness({
      current: ticket({
        booking: {
          ...ticket().booking,
          showtime: showtime({ ...showtimeAt(30) }),
        },
      }),
    });

    const error = await capture(service.checkIn('t-1.tok-1.sig', 'staff-1'));

    expect(error.code).toBe(ERROR_CODES.CHECKIN_NOT_OPEN);
    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('rejects a scan after the showtime ended, even before the sweep ran', async () => {
    const { service } = harness({
      current: ticket({
        booking: {
          ...ticket().booking,
          showtime: showtime({ ...showtimeAt(-180) }),
        },
      }),
    });

    const error = await capture(service.checkIn('t-1.tok-1.sig', 'staff-1'));

    expect(error.code).toBe(ERROR_CODES.TICKET_EXPIRED);
  });

  it('CHECKIN_WINDOW_BYPASS lets a scan through before the showtime starts', async () => {
    const { service, markCalls } = harness({
      checkinWindowBypass: true,
      current: ticket({
        booking: {
          ...ticket().booking,
          showtime: showtime({ ...showtimeAt(30) }),
        },
      }),
    });

    const result = await service.checkIn('t-1.tok-1.sig', 'staff-1');

    expect(markCalls).toHaveLength(1);
    expect(result.status).toBe('used');
  });

  it('reports the loser of a concurrent scan as already used', async () => {
    const { service } = harness({
      current: ticket(),
      markCount: 0,
      reRead: ticket({ status: 'used', usedAt: new Date() }),
    });

    const error = await capture(service.checkIn('t-1.tok-1.sig', 'staff-1'));

    expect(error.code).toBe(ERROR_CODES.TICKET_ALREADY_USED);
  });
});
