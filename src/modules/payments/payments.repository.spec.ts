import { PaymentsRepository } from './payments.repository';
import type { PrismaService } from 'src/database/prisma/prisma.service';

// ESM-only (@nestjs/config) and the generated Prisma client cannot load
// under jest — the repository is built over injected fakes, so mock the
// modules away (same convention as tickets.repository.spec.ts).
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

describe('PaymentsRepository.claimRefund', () => {
  /**
   * Stub transaction client emulating the two statements the claim runs:
   * conditional updateMany (eligibility WHERE) then a token-scoped read-back
   * of the incremented counter.
   */
  function makeClaimRepository(options: {
    eligible?: boolean;
    attempts?: number;
  }) {
    const state = { attempts: options.attempts ?? 0 };
    const calls: { updateMany: unknown[]; findFirst: unknown[] } = {
      updateMany: [],
      findFirst: [],
    };
    const client = {
      refund: {
        updateMany: (args: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          calls.updateMany.push(args);
          if (!options.eligible) return Promise.resolve({ count: 0 });
          state.attempts += 1;
          return Promise.resolve({ count: 1 });
        },
        findFirst: (args: { where: Record<string, unknown> }) => {
          calls.findFirst.push(args);
          return Promise.resolve({ attempts: state.attempts });
        },
      },
    };
    const prisma = {
      $transaction: <T>(fn: (tx: unknown) => Promise<T>) => fn(client),
    };
    const repository = new PaymentsRepository(
      prisma as unknown as PrismaService,
    );
    return { repository, calls, state };
  }

  it('returns the post-increment attempt count read back by the claim token', async () => {
    const { repository, calls } = makeClaimRepository({
      eligible: true,
      attempts: 10,
    });

    const claim = await repository.claimRefund(
      'r-1',
      new Date(Date.now() - 60_000),
      'token-1',
    );

    // The authoritative value: 10 prior claims + this one = 11.
    expect(claim).toEqual({ count: 1, attempts: 11 });
    const update = calls.updateMany[0] as {
      data: Record<string, unknown>;
    };
    expect(update.data).toMatchObject({
      status: 'processing',
      providerRequestId: 'r-1',
      claimToken: 'token-1',
      attempts: { increment: 1 },
    });
    // Read-back is scoped to THIS claim's token — never a stale snapshot.
    expect(calls.findFirst[0]).toEqual({
      where: { id: 'r-1', claimToken: 'token-1' },
      select: { attempts: true },
    });
  });

  it('returns count 0 and no attempt when the row is not claimable', async () => {
    const { repository, calls } = makeClaimRepository({ eligible: false });

    const claim = await repository.claimRefund('r-1', new Date(), 'token-1');

    expect(claim).toEqual({ count: 0, attempts: null });
    expect(calls.findFirst).toHaveLength(0); // no read-back without a claim
  });
});

describe('PaymentsRepository settlement reconciliation queries', () => {
  function makeReconciliationRepository() {
    const captured: {
      findMany?: Record<string, unknown>;
      updateMany?: Record<string, unknown>;
    } = {};
    const repository = new PaymentsRepository({
      settlementReconciliation: {
        findMany: (args: Record<string, unknown>) => {
          captured.findMany = args;
          return Promise.resolve([]);
        },
        updateMany: (args: Record<string, unknown>) => {
          captured.updateMany = args;
          return Promise.resolve({ count: 1 });
        },
      },
    } as unknown as PrismaService);
    return { repository, captured };
  }

  it('lists only pending obligations, oldest first, with operator context', async () => {
    const { repository, captured } = makeReconciliationRepository();

    await repository.getPendingSettlementReconciliations();

    expect(captured.findMany).toMatchObject({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
    const include = captured.findMany!.include as Record<string, unknown>;
    expect(Object.keys(include).sort()).toEqual([
      'booking',
      'payment',
      'transfer',
    ]);
  });

  it('resolves conditionally on still-pending so history is never rewritten', async () => {
    const { repository, captured } = makeReconciliationRepository();

    await repository.resolveSettlementReconciliation('rec-1', 'paid manually');

    const args = captured.updateMany!;
    expect(args.where).toEqual({ id: 'rec-1', status: 'pending' });
    const data = args.data as Record<string, unknown>;
    expect(data).toMatchObject({
      status: 'resolved',
      resolutionNote: 'paid manually',
    });
    expect(data.resolvedAt).toBeInstanceOf(Date);
  });
});

describe('PaymentsRepository transfer settlement lookups', () => {
  function makeLookupRepository(options: {
    acquisition?: Record<string, unknown> | null;
    successfulTransferPayments?: { id: string }[];
  }) {
    const calls: { findFirst?: unknown; findMany?: unknown } = {};
    const client = {
      ticketTransfer: {
        findFirst: (args: Record<string, unknown>) => {
          calls.findFirst = args;
          return Promise.resolve(options.acquisition ?? null);
        },
      },
      payment: {
        findMany: (args: Record<string, unknown>) => {
          calls.findMany = args;
          return Promise.resolve(options.successfulTransferPayments ?? []);
        },
      },
    };
    const repository = new PaymentsRepository({} as PrismaService);
    return { repository, client, calls };
  }

  it('finds the latest accepted deal that delivered the ticket to the sender', async () => {
    const { repository, client, calls } = makeLookupRepository({
      acquisition: { id: 'tr-1', amount: 125000, settledPaymentId: 'pay-1' },
    });

    const deal = await repository.getTicketAcquisitionTransfer(
      't-1',
      'u-2',
      client as never,
    );

    expect(deal).toEqual({
      id: 'tr-1',
      amount: 125000,
      settledPaymentId: 'pay-1',
    });
    expect(calls.findFirst).toMatchObject({
      where: { ticketId: 't-1', recipientId: 'u-2', status: 'accepted' },
      orderBy: { updatedAt: 'desc' },
    });
  });

  it('resolves the transfer settlement by settledPaymentId, never by timestamp', async () => {
    const { repository, client, calls } = makeLookupRepository({
      successfulTransferPayments: [{ id: 'pay-a' }, { id: 'pay-b' }],
    });

    const lookup = await repository.getTransferSettlementPaymentRow(
      'tr-1',
      'pay-b',
      client as never,
    );

    expect(lookup).toEqual({ resolved: true, payment: { id: 'pay-b' } });
    expect(calls.findMany).toEqual({
      where: { transferId: 'tr-1', kind: 'transfer', status: 'success' },
      select: { id: true },
    });
  });

  it('fails closed when several successful charges have no settler', async () => {
    const { repository, client } = makeLookupRepository({
      successfulTransferPayments: [{ id: 'pay-a' }, { id: 'pay-b' }],
    });

    const lookup = await repository.getTransferSettlementPaymentRow(
      'tr-1',
      null,
      client as never,
    );

    expect(lookup).toEqual({ resolved: false });
  });

  it('resolves a single successful charge with no pointer', async () => {
    const { repository, client } = makeLookupRepository({
      successfulTransferPayments: [{ id: 'pay-a' }],
    });

    const lookup = await repository.getTransferSettlementPaymentRow(
      'tr-1',
      null,
      client as never,
    );

    expect(lookup).toEqual({ resolved: true, payment: { id: 'pay-a' } });
  });
});
