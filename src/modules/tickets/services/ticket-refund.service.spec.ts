import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { showtimeStartingInMinutes } from 'src/common/utils/showtime-fixture';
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
jest.mock('src/modules/notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));

function futureShowtime(hoursOut: number) {
  return showtimeStartingInMinutes(hoursOut * 60, 0);
}

function harness(
  totalPrice: number,
  hoursOut = 5,
  transfer?: { id: string; amount: number } | null,
) {
  // Plain stub functions, not jest.fn(): @types/jest types every bare mock
  // as `any` (trips no-unsafe-*), while these stay fully typed and the call
  // log is just an array. The service now drives a TicketsRepository, so the
  // stubs record repository calls and `withTransaction` just runs the callback.
  interface UpdateCall {
    where: { id: string };
    data: Record<string, unknown>;
  }
  const ticketUpdates: UpdateCall[] = [];
  const bookingUpdates: UpdateCall[] = [];
  const reservationDeletes: { where: unknown }[] = [];
  const refundCreates: { data: unknown }[] = [];
  const ticketsRepository = {
    getOwningAcceptedTransfer: (): Promise<{
      id: string;
      amount: { valueOf: () => number };
    } | null> =>
      Promise.resolve(
        transfer
          ? {
              id: transfer.id,
              amount: { valueOf: () => transfer.amount },
            }
          : null,
      ),
    getLatestSuccessfulTransferPayment: (): Promise<{ id: string }> =>
      Promise.resolve({ id: 'pay-transfer' }),
    getLatestBookingPayment: (): Promise<{ id: string; method: string }> =>
      Promise.resolve({ id: 'pay-1', method: 'vnpay' }),
    withTransaction: <R>(cb: (tx: unknown) => R): Promise<R> =>
      Promise.resolve(cb({})),
    updateTicket: (
      id: string,
      data: Record<string, unknown>,
    ): Promise<null> => {
      ticketUpdates.push({ where: { id }, data });
      return Promise.resolve(null);
    },
    updateBooking: (
      id: string,
      data: Record<string, unknown>,
    ): Promise<null> => {
      bookingUpdates.push({ where: { id }, data });
      return Promise.resolve(null);
    },
    deleteSeatReservations: (bookingId: string): Promise<null> => {
      reservationDeletes.push({ where: { bookingId } });
      return Promise.resolve(null);
    },
    createRefund: (data: unknown): Promise<null> => {
      refundCreates.push({ data });
      return Promise.resolve(null);
    },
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
  const notifications = {
    notifyTicketCancelled: (): Promise<void> => Promise.resolve(),
  };
  const service = new TicketRefundService(
    ticketsRepository as unknown as import('../tickets.repository').TicketsRepository,
    tickets as unknown as import('./tickets.service').TicketsService,
    notifications as unknown as import('src/modules/notifications/notifications.service').NotificationsService,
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
  it('refunds every dong paid and frees the seats', async () => {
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
      refundAmount: 150_000,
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
          amount: 150_000,
          status: 'processing',
          reason: 'user_cancelled',
        },
      },
    ]);
  });

  it('cancels a zero-total ticket without writing a ₫0 refund row', async () => {
    const { service, ticketUpdates, reservationDeletes, refundCreates } =
      harness(0);

    const result = await service.cancelTicketWithRefund('t-1', 'u-1');

    expect(result).toEqual({
      success: true,
      refundStatus: 'none',
      refundAmount: 0,
    });
    expect(refundCreates).toHaveLength(0);
    // No money moves, but the entitlement still dies and the seats still free up.
    expect(ticketUpdates).toHaveLength(1);
    expect(reservationDeletes).toHaveLength(1);
  });

  it('rejects cancellation inside 2 hours of showtime', async () => {
    // 90 minutes out: the old one-hour window let this through.
    const { service } = harness(150_000, 1.5);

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

  it('refunds the recipient transfer charge, not the sender order, after a settled transfer', async () => {
    // The ticket arrived through a paid deal: the sender's order was already
    // refunded at settlement, so paying it again would double the refund.
    const { service, bookingUpdates, refundCreates, ticketUpdates } = harness(
      150_000,
      5,
      { id: 'tr-1', amount: 150_000 },
    );

    const result = await service.cancelTicketWithRefund('t-1', 'u-2');

    expect(result).toEqual({
      success: true,
      refundStatus: 'processing',
      refundAmount: 150_000,
    });
    expect(refundCreates).toEqual([
      {
        data: {
          paymentId: 'pay-transfer',
          amount: 150_000,
          status: 'processing',
          reason: 'user_cancelled',
        },
      },
    ]);
    // The booking is the sender's order record: it stays `paid` history.
    expect(bookingUpdates).toHaveLength(0);
    // The entitlement still dies and the seats still free up.
    expect(ticketUpdates[0].data.status).toBe('refunded');
  });

  it('trusts the frozen transfer amount over a drifted booking total', async () => {
    const { service, refundCreates } = harness(160_000, 5, {
      id: 'tr-1',
      amount: 150_000,
    });

    const result = await service.cancelTicketWithRefund('t-1', 'u-2');

    expect(result.refundAmount).toBe(150_000);
    expect(refundCreates[0].data).toMatchObject({ amount: 150_000 });
  });
});
