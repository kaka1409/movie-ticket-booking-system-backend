import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { TicketRefundService } from './ticket-refund.service';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load
// under jest — both are injected fakes here, so mock the modules away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('./tickets.service', () => ({
  TicketsService: class TicketsService {},
}));

function futureShowtime(hoursOut: number) {
  const start = new Date(Date.now() + hoursOut * 3600_000);
  const date = new Date(start);
  date.setHours(0, 0, 0, 0);
  return { date, startTime: start, endTime: start };
}

function harness(totalPrice: number, hoursOut = 5) {
  // Plain stub functions, not jest.fn(): @types/jest types every bare mock
  // as `any` (trips no-unsafe-*), while these stay fully typed and the call
  // log is just an array. Only the callback form of $transaction is stubbed
  // — this spec never touches the array form.
  interface UpdateCall {
    where: { id: string };
    data: Record<string, unknown>;
  }
  const ticketUpdates: UpdateCall[] = [];
  const bookingUpdates: UpdateCall[] = [];
  const reservationDeletes: { where: unknown }[] = [];
  const refundCreates: { data: unknown }[] = [];
  const tx = {
    ticket: {
      update: (args: UpdateCall): Promise<null> => {
        ticketUpdates.push(args);
        return Promise.resolve(null);
      },
    },
    booking: {
      update: (args: UpdateCall): Promise<null> => {
        bookingUpdates.push(args);
        return Promise.resolve(null);
      },
    },
    seatReservation: {
      deleteMany: (args: { where: unknown }): Promise<null> => {
        reservationDeletes.push(args);
        return Promise.resolve(null);
      },
    },
    refund: {
      create: (args: { data: unknown }): Promise<null> => {
        refundCreates.push(args);
        return Promise.resolve(null);
      },
    },
  };
  const prisma = {
    payment: {
      findFirst: (): Promise<{ id: string } | null> =>
        Promise.resolve({ id: 'pay-1' }),
    },
    $transaction: <R>(cb: (tx: Record<string, unknown>) => R): Promise<R> =>
      Promise.resolve(cb(tx)),
  };
  const tickets = {
    requireActiveOwnedTicket: (): Promise<{
      id: string;
      bookingId: string;
      booking: {
        totalPrice: { valueOf: () => number };
        showtime: { date: Date; startTime: Date; endTime: Date };
      };
    }> =>
      Promise.resolve({
        id: 't-1',
        bookingId: 'b-1',
        booking: {
          totalPrice: { valueOf: () => totalPrice },
          showtime: futureShowtime(hoursOut),
        },
      }),
  };
  const service = new TicketRefundService(
    prisma as unknown as import('src/database/prisma/prisma.service').PrismaService,
    tickets as unknown as import('./tickets.service').TicketsService,
  );
  return {
    service,
    ticketUpdates,
    bookingUpdates,
    reservationDeletes,
    refundCreates,
  };
}

describe('TicketRefundService.cancelTicketWithRefund', () => {
  it('refunds total minus the flat fee and frees the seats', async () => {
    const {
      service,
      ticketUpdates,
      bookingUpdates,
      reservationDeletes,
      refundCreates,
    } = harness(150_000);

    const result = await service.cancelTicketWithRefund('t-1', 'u-1');

    expect(result).toEqual({
      success: true,
      refundStatus: 'processing',
      refundAmount: 130_000,
    });
    expect(ticketUpdates).toHaveLength(1);
    expect(ticketUpdates[0].where).toEqual({ id: 't-1' });
    expect(ticketUpdates[0].data.status).toBe('refunded');
    expect(ticketUpdates[0].data.revokedAt).toBeInstanceOf(Date);
    expect(bookingUpdates).toEqual([
      { where: { id: 'b-1' }, data: { status: 'cancelled' } },
    ]);
    expect(reservationDeletes).toEqual([{ where: { bookingId: 'b-1' } }]);
    expect(refundCreates).toEqual([
      {
        data: {
          paymentId: 'pay-1',
          amount: 130_000,
          status: 'processing',
          reason: 'user_cancelled',
        },
      },
    ]);
  });

  it('clamps the refund to 0 for a ticket cheaper than the fee — still cancellable', async () => {
    const { service, ticketUpdates, reservationDeletes, refundCreates } =
      harness(15_000);

    const result = await service.cancelTicketWithRefund('t-1', 'u-1');

    expect(result).toEqual({
      success: true,
      refundStatus: 'none',
      refundAmount: 0,
    });
    // No money moves, so no dangling ₫0 refund row.
    expect(refundCreates).toHaveLength(0);
    // …but the entitlement still dies and the seats still free up.
    expect(ticketUpdates).toHaveLength(1);
    expect(reservationDeletes).toHaveLength(1);
  });

  it('rejects cancellation inside 1 hour of showtime', async () => {
    const { service } = harness(150_000, 0.5);

    let caught: unknown;
    try {
      await service.cancelTicketWithRefund('t-1', 'u-1');
    } catch (error: unknown) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppException);
    const appError = caught as AppException;
    expect(appError.code).toBe(ERROR_CODES.MODIFICATION_NOT_ALLOWED);
    expect(appError.getStatus()).toBe(HttpStatus.CONFLICT);
  });
});
