import { HttpStatus } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import type { AppExceptionInit } from 'src/common/response/error.response';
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
  revokeCount = 1,
  adminStatus = 'active',
  bookingLookup:
    | { resolved: true; payment: { id: string; method: string } | null }
    | { resolved: false } = {
    resolved: true,
    payment: { id: 'pay-1', method: 'vnpay' },
  },
) {
  // Plain stub functions, not jest.fn(): @types/jest types every bare mock
  // as `any` (trips no-unsafe-*), while these stay fully typed and the call
  // log is just an array. The service now drives a TicketsRepository, so the
  // stubs record repository calls and `withTransaction` just runs the callback.
  interface UpdateCall {
    where: { id: string };
    data: Record<string, unknown>;
  }
  interface RevokeCall {
    id: string;
    revokedAt: Date;
  }
  const revokes: RevokeCall[] = [];
  const bookingUpdates: UpdateCall[] = [];
  const reservationDeletes: { where: unknown }[] = [];
  const refundCreates: { data: unknown }[] = [];
  const ticketsRepository = {
    getOwningAcceptedTransfer: (): Promise<{
      id: string;
      amount: { valueOf: () => number };
      settledPaymentId: string | null;
    } | null> =>
      Promise.resolve(
        transfer
          ? {
              id: transfer.id,
              amount: { valueOf: () => transfer.amount },
              settledPaymentId: 'pay-transfer',
            }
          : null,
      ),
    getTransferSettlementPayment: (): Promise<{
      resolved: true;
      payment: { id: string };
    }> => Promise.resolve({ resolved: true, payment: { id: 'pay-transfer' } }),
    getBookingSettlementPayment: (): Promise<
      | { resolved: true; payment: { id: string; method: string } | null }
      | { resolved: false }
    > => Promise.resolve(bookingLookup),
    withTransaction: <R>(cb: (client: unknown) => R): Promise<R> =>
      Promise.resolve(cb({})),
    revokeTicketForRefund: (
      id: string,
      revokedAt: Date,
    ): Promise<{ count: number }> => {
      revokes.push({ id, revokedAt });
      return Promise.resolve({ count: revokeCount });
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
    getTicketForAdminCancel: (id: string) => {
      const adminTicket = {
        id,
        ownerId: 'u-1',
        bookingId: 'b-1',
        status: adminStatus,
        revokedAt: null,
        booking: { status: 'paid', totalPrice: { valueOf: () => totalPrice } },
      };
      return Promise.resolve(adminTicket);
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
  const pushed: { userId: string; payload: unknown }[] = [];
  const notifications = {
    // Written inside the refund transaction; the payload is pushed after commit.
    notifyTicketCancelledWithin: (
      _tx: unknown,
      input: { userId: string; ticketId: string },
    ): Promise<{ userId: string; payload: unknown }> =>
      Promise.resolve({ userId: input.userId, payload: { id: 'n-1' } }),
    publishDelivered: (batch: { userId: string; payload: unknown }[]): void => {
      pushed.push(...batch);
    },
  };
  const service = new TicketRefundService(
    ticketsRepository as unknown as import('../tickets.repository').TicketsRepository,
    tickets as unknown as import('./tickets.service').TicketsService,
    notifications as unknown as import('src/modules/notifications/notifications.service').NotificationsService,
  );
  return {
    service,
    revokes,
    bookingUpdates,
    reservationDeletes,
    refundCreates,
    pushed,
  };
}

describe('TicketRefundService.cancelTicketWithRefund', () => {
  it('refunds every dong paid and frees the seats', async () => {
    const {
      service,
      revokes,
      bookingUpdates,
      reservationDeletes,
      refundCreates,
      pushed,
    } = harness(150_000);

    const result = await service.cancelTicketWithRefund('t-1', 'u-1');

    expect(result).toEqual({
      success: true,
      refundStatus: 'processing',
      refundAmount: 150_000,
    });
    expect(revokes).toHaveLength(1);
    expect(revokes[0].id).toBe('t-1');
    expect(revokes[0].revokedAt).toBeInstanceOf(Date);
    expect(bookingUpdates).toEqual([
      { where: { id: 'b-1' }, data: { status: 'cancelled' } },
    ]);
    expect(reservationDeletes).toEqual([{ where: { bookingId: 'b-1' } }]);
    expect(refundCreates).toEqual([
      {
        data: {
          paymentId: 'pay-1',
          amount: 150_000,
          status: 'pending',
          reason: 'user_cancelled',
        },
      },
    ]);
    // The owner is told in the same transaction that revoked the ticket; the
    // push happens after it commits, exactly once.
    expect(pushed.map((notice) => notice.userId)).toEqual(['u-1']);
  });

  it('never pushes a cancellation receipt for a lost revoke race', async () => {
    const { service, pushed } = harness(150_000, 5, undefined, 0);

    await expect(
      service.cancelTicketWithRefund('t-1', 'u-1'),
    ).rejects.toMatchObject<Partial<AppExceptionInit>>({
      code: ERROR_CODES.TICKET_NOT_ACTIVE,
    });
    expect(pushed).toEqual([]);
  });

  it('cancels a zero-total ticket without writing a ₫0 refund row', async () => {
    const { service, revokes, reservationDeletes, refundCreates } = harness(0);

    const result = await service.cancelTicketWithRefund('t-1', 'u-1');

    expect(result).toEqual({
      success: true,
      refundStatus: 'none',
      refundAmount: 0,
    });
    expect(refundCreates).toHaveLength(0);
    // No money moves, but the entitlement still dies and the seats still free up.
    expect(revokes).toHaveLength(1);
    expect(reservationDeletes).toHaveLength(1);
  });

  it('refuses to refund when the ticket already left `active` (double-cancel race)', async () => {
    // The conditional update matched 0 rows: another request won the state
    // transition, so this one must roll back instead of inserting a 2nd refund.
    const { service, bookingUpdates, reservationDeletes, refundCreates } =
      harness(150_000, 5, null, 0);

    let caught: unknown;
    try {
      await service.cancelTicketWithRefund('t-1', 'u-1');
    } catch (error: unknown) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppException);
    expect((caught as AppException).code).toBe(ERROR_CODES.TICKET_NOT_ACTIVE);
    expect((caught as AppException).getStatus()).toBe(HttpStatus.CONFLICT);
    expect(refundCreates).toHaveLength(0);
    expect(bookingUpdates).toHaveLength(0);
    expect(reservationDeletes).toHaveLength(0);
  });

  it('fails closed when the settlement winner cannot be proven', async () => {
    // Legacy row: several successful charges, no settledPaymentId. Refunding
    // ANY candidate could pay the wrong rail — the cancel is refused before
    // the transaction and an operator reconciles the row.
    const { service, revokes, refundCreates, bookingUpdates } = harness(
      150_000,
      5,
      null,
      1,
      'active',
      { resolved: false },
    );

    let caught: unknown;
    try {
      await service.cancelTicketWithRefund('t-1', 'u-1');
    } catch (error: unknown) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppException);
    expect((caught as AppException).code).toBe(
      ERROR_CODES.SETTLEMENT_IDENTITY_UNRESOLVED,
    );
    expect((caught as AppException).getStatus()).toBe(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    // Nothing was revoked, freed or queued — the ticket stays live.
    expect(revokes).toHaveLength(0);
    expect(refundCreates).toHaveLength(0);
    expect(bookingUpdates).toHaveLength(0);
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
    const { service, bookingUpdates, refundCreates, revokes } = harness(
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
          status: 'pending',
          reason: 'user_cancelled',
        },
      },
    ]);
    // The booking is the sender's order record: it stays `paid` history.
    expect(bookingUpdates).toHaveLength(0);
    // The entitlement still dies and the seats still free up.
    expect(revokes).toHaveLength(1);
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

describe('TicketRefundService.adminCancelTicket', () => {
  it('refunds the owner even though the showtime window does not apply to staff', async () => {
    // 90 minutes out: a customer cancel would be refused here.
    const { service, refundCreates, revokes } = harness(150_000, 1.5);

    const result = await service.adminCancelTicket('t-1');

    expect(result).toMatchObject({ success: true, refundAmount: 150_000 });
    expect(revokes).toHaveLength(1);
    expect(refundCreates[0].data).toMatchObject({
      reason: 'admin_cancelled',
      amount: 150_000,
    });
  });

  it('refuses a ticket that is no longer active before opening a transaction', async () => {
    const { service, refundCreates, revokes } = harness(
      150_000,
      5,
      null,
      1,
      'used',
    );

    let caught: unknown;
    try {
      await service.adminCancelTicket('t-1');
    } catch (error: unknown) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppException);
    expect((caught as AppException).code).toBe(ERROR_CODES.TICKET_NOT_ACTIVE);
    expect(revokes).toHaveLength(0);
    expect(refundCreates).toHaveLength(0);
  });
});
