import { NotFoundException } from '@nestjs/common';
import type { Prisma } from 'src/generated/prisma/client';
import type { PaymentMethodOption } from 'src/generated/prisma/client';
import type { PaymentsRepository } from '../payments.repository';
import type { AdminRefundRow } from '../mappers/admin-refund.mapper';
import type { AdminReconciliationRow } from '../mappers/admin-reconciliation.mapper';
import { PaymentsService } from './payments.service';

// PrismaService pulls the ESM-only pg adapter — mock it away (same trick as
// ticket-refund.service.spec); the catalog only reads through the repository.
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
// The gateway adapters read config; this CommonJS test cannot require the
// ESM-only @nestjs/config module.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

const now = new Date('2026-10-23T00:00:00.000Z');

/** Prisma.Decimal stand-in — the mapper only ever calls Number() on it. */
const dec = (value: number): Prisma.Decimal =>
  ({ valueOf: () => value }) as unknown as Prisma.Decimal;

function refundRow(overrides: Partial<AdminRefundRow> = {}): AdminRefundRow {
  return {
    id: 'rf-1',
    paymentId: 'pay-1',
    amount: dec(125000),
    status: 'succeeded',
    reason: 'user_cancelled',
    attempts: 1,
    providerRequestId: 'rf-1',
    providerRefundId: 'SIM-RFND-rf-1',
    failureReason: null,
    completedAt: now,
    createdAt: now,
    updatedAt: now,
    payment: {
      id: 'pay-1',
      method: 'simulated',
      amount: dec(125000),
      transactionRef: 'PS-ABCD1234',
      kind: 'booking',
      transfer: null,
      booking: {
        id: 'b-1',
        status: 'paid',
        user: { id: 'u-1', fullname: 'Anh', email: 'a@prime.dev' },
      },
    },
    ...overrides,
  } as AdminRefundRow;
}

function reconciliationRow(
  overrides: Partial<AdminReconciliationRow> = {},
): AdminReconciliationRow {
  return {
    id: 'rec-1',
    transferId: 'tr-1',
    bookingId: 'b-1',
    paymentId: 'pay-1',
    reason: 'ambiguous_settlement_identity',
    status: 'pending',
    resolutionNote: null,
    createdAt: now,
    updatedAt: now,
    resolvedAt: null,
    transfer: {
      id: 'tr-1',
      status: 'accepted',
      ticketId: 'tk-1',
      amount: dec(125000),
      recipient: { id: 'u-2', fullname: 'Binh', email: 'b@prime.dev' },
    },
    booking: {
      id: 'b-1',
      status: 'paid',
      user: { id: 'u-1', fullname: 'Anh', email: 'a@prime.dev' },
    },
    payment: {
      id: 'pay-1',
      method: 'momo',
      amount: dec(125000),
      transactionRef: 'MOMO-123',
    },
    ...overrides,
  };
}

function row(
  overrides: Partial<PaymentMethodOption> & Pick<PaymentMethodOption, 'id'>,
): PaymentMethodOption {
  return {
    nameEn: 'Name',
    nameVi: null,
    descriptionEn: 'Description',
    descriptionVi: null,
    sortOrder: 0,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

/** Repository order is `sort_order`; the service must not re-sort. */
const ROWS: PaymentMethodOption[] = [
  row({
    id: 'simulated',
    nameEn: 'Simulated Payment',
    nameVi: 'Thanh toán mô phỏng',
    descriptionEn: 'Demo flow — no real money moves',
    descriptionVi: 'Luồng demo — không phát sinh giao dịch thật',
    sortOrder: 0,
  }),
  row({
    id: 'momo',
    nameEn: 'MoMo E-Wallet',
    nameVi: 'Ví MoMo',
    descriptionEn: 'Fast & Secure',
    descriptionVi: 'Nhanh & an toàn',
    sortOrder: 1,
  }),
  row({
    id: 'vnpay',
    nameEn: 'VNPAY',
    nameVi: 'VNPAY',
    descriptionEn: 'Bank Transfer',
    descriptionVi: 'Chuyển khoản ngân hàng',
    sortOrder: 2,
  }),
];

function harness(
  options: {
    rows?: PaymentMethodOption[];
    row?: PaymentMethodOption | null;
    isEnabled?: (method: string) => boolean;
    refundRows?: AdminRefundRow[];
    refundTotal?: number;
    refundById?: AdminRefundRow | null;
    retryCount?: number;
    reconciliationRows?: AdminReconciliationRow[];
    reconciliationTotal?: number;
    reconciliationById?: AdminReconciliationRow | null;
    resolveCount?: number;
  } = {},
) {
  const invalidated: string[] = [];
  const patched: { id: string; data: Record<string, unknown> }[] = [];

  const repository = {
    getPaymentMethodOptions: () => Promise.resolve(options.rows ?? ROWS),
    getPaymentMethodOptionById: () => Promise.resolve(options.row ?? null),
    updatePaymentMethodOptionById: (
      id: PaymentMethodOption['id'],
      data: Record<string, unknown>,
    ) => {
      patched.push({ id, data });
      return Promise.resolve(row({ id, ...data }));
    },
    getAdminRefunds: jest.fn(() => Promise.resolve(options.refundRows ?? [])),
    countAdminRefunds: jest.fn(() => Promise.resolve(options.refundTotal ?? 0)),
    getAdminRefundById: jest.fn(() =>
      Promise.resolve(options.refundById ?? null),
    ),
    retryFailedRefund: jest.fn(() =>
      Promise.resolve({ count: options.retryCount ?? 1 }),
    ),
    getAdminReconciliations: jest.fn(() =>
      Promise.resolve(options.reconciliationRows ?? []),
    ),
    countAdminReconciliations: jest.fn(() =>
      Promise.resolve(options.reconciliationTotal ?? 0),
    ),
    getAdminReconciliationById: jest.fn(() =>
      Promise.resolve(options.reconciliationById ?? null),
    ),
    resolveSettlementReconciliation: jest.fn(() =>
      Promise.resolve({ count: options.resolveCount ?? 1 }),
    ),
  };

  const service = new PaymentsService(
    repository as unknown as PaymentsRepository,
    {
      isEnabled: options.isEnabled ?? (() => true),
    } as never,
    {
      invalidateNamespaces: (namespace: string) => {
        invalidated.push(namespace);
        return Promise.resolve();
      },
    } as never,
  );

  return { service, patched, invalidated, repository };
}

describe('PaymentsService.getAllPaymentMethods', () => {
  it('returns English labels by default, in catalog order', async () => {
    const { service } = harness();

    await expect(service.getAllPaymentMethods()).resolves.toEqual([
      {
        id: 'simulated',
        name: 'Simulated Payment',
        description: 'Demo flow — no real money moves',
        enabled: true,
      },
      {
        id: 'momo',
        name: 'MoMo E-Wallet',
        description: 'Fast & Secure',
        enabled: true,
      },
      {
        id: 'vnpay',
        name: 'VNPAY',
        description: 'Bank Transfer',
        enabled: true,
      },
    ]);
  });

  it('returns Vietnamese labels for vn', async () => {
    const { service } = harness();

    const methods = await service.getAllPaymentMethods('vn');

    expect(methods.map((method) => [method.id, method.name])).toEqual([
      ['simulated', 'Thanh toán mô phỏng'],
      ['momo', 'Ví MoMo'],
      ['vnpay', 'VNPAY'],
    ]);
    expect(methods[2].description).toBe('Chuyển khoản ngân hàng');
  });

  it('falls back to English when the Vietnamese label is missing', async () => {
    const { service } = harness({
      rows: [row({ id: 'momo', nameEn: 'MoMo E-Wallet', nameVi: null })],
    });

    const [method] = await service.getAllPaymentMethods('vn');

    expect(method.name).toBe('MoMo E-Wallet');
  });

  it('lists a disabled method instead of hiding it (coming soon)', async () => {
    const { service } = harness({
      isEnabled: (method) => method === 'simulated',
    });

    const methods = await service.getAllPaymentMethods();

    expect(methods.map((method) => [method.id, method.enabled])).toEqual([
      ['simulated', true],
      ['momo', false],
      ['vnpay', false],
    ]);
  });

  it('turns a method off when the operator deactivates the row', async () => {
    const { service } = harness({
      rows: [row({ id: 'simulated', isActive: false })],
    });

    const [method] = await service.getAllPaymentMethods();

    expect(method.enabled).toBe(false);
  });
});

describe('PaymentsService.updatePaymentMethod', () => {
  it('patches the row and invalidates the catalog cache', async () => {
    const { service, patched, invalidated } = harness({
      row: row({ id: 'simulated' }),
    });

    const updated = await service.updatePaymentMethod('simulated', {
      nameEn: 'Demo',
      isActive: false,
    });

    expect(updated).toMatchObject({ id: 'simulated', nameEn: 'Demo' });
    expect(patched).toEqual([
      { id: 'simulated', data: { nameEn: 'Demo', isActive: false } },
    ]);
    expect(invalidated).toEqual(['payment-methods']);
  });

  it('rejects an id that is not a PaymentMethod enum member without touching the DB', async () => {
    const { service, patched } = harness();

    await expect(
      service.updatePaymentMethod('paypal', {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(patched).toHaveLength(0);
  });

  it('rejects a known enum member that has no catalog row', async () => {
    const { service, patched } = harness({ row: null });

    await expect(
      service.updatePaymentMethod('momo', {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(patched).toHaveLength(0);
  });
});

describe('PaymentsService admin refunds', () => {
  it('lists refunds newest-first with pagination meta', async () => {
    const { service, repository } = harness({
      refundRows: [refundRow()],
      refundTotal: 45,
    });

    const result = await service.getAdminRefunds({ page: 2, limit: 20 });

    expect(repository.getAdminRefunds).toHaveBeenCalledWith({
      where: {},
      skip: 20,
      take: 20,
    });
    expect(result.pagination).toEqual({
      total: 45,
      totalPages: 3,
      page: 2,
      limit: 20,
      hasNextPage: true,
    });
    expect(result.refunds[0]).toMatchObject({
      id: 'rf-1',
      amount: 125000,
      status: 'succeeded',
      reason: 'user_cancelled',
      payment: {
        id: 'pay-1',
        method: 'simulated',
        amount: 125000,
        transactionRef: 'PS-ABCD1234',
        booking: {
          id: 'b-1',
          status: 'paid',
          user: { id: 'u-1', name: 'Anh', email: 'a@prime.dev' },
        },
      },
    });
  });

  it('passes the status filter into the where clause', async () => {
    const { service, repository } = harness();

    await service.getAdminRefunds({ status: 'failed' });

    expect(repository.getAdminRefunds).toHaveBeenCalledWith({
      where: { status: 'failed' },
      skip: 0,
      take: 20,
    });
  });

  it('returns one refund detail', async () => {
    const { service } = harness({ refundById: refundRow() });

    const refund = await service.getAdminRefund('rf-1');

    expect(refund.id).toBe('rf-1');
    expect(refund.payment.booking.user.email).toBe('a@prime.dev');
  });

  it('404s an unknown refund id', async () => {
    const { service } = harness({ refundById: null });

    await expect(service.getAdminRefund('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('requeues a failed refund and returns the fresh row', async () => {
    const { service, repository } = harness({
      refundById: refundRow({ status: 'pending', attempts: 0 }),
    });

    const refund = await service.retryAdminRefund('rf-1');

    expect(repository.retryFailedRefund).toHaveBeenCalledWith('rf-1');
    expect(refund.status).toBe('pending');
  });

  it('409s when the conditional retry matched 0 rows', async () => {
    const { service } = harness({
      refundById: refundRow({ status: 'succeeded' }),
      retryCount: 0,
    });

    await expect(service.retryAdminRefund('rf-1')).rejects.toMatchObject({
      code: 'CONFLICT',
    });
  });

  it('404s a retry for an unknown refund id', async () => {
    const { service, repository } = harness({ refundById: null });

    await expect(service.retryAdminRefund('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repository.retryFailedRefund).not.toHaveBeenCalled();
  });
});

describe('PaymentsService admin reconciliations', () => {
  it('lists the queue oldest-first with pagination meta', async () => {
    const { service, repository } = harness({
      reconciliationRows: [reconciliationRow()],
      reconciliationTotal: 30,
    });

    const result = await service.getAdminReconciliations({
      page: 2,
      limit: 20,
    });

    expect(repository.getAdminReconciliations).toHaveBeenCalledWith({
      where: {},
      skip: 20,
      take: 20,
    });
    expect(result.pagination).toEqual({
      total: 30,
      totalPages: 2,
      page: 2,
      limit: 20,
      hasNextPage: false,
    });
    expect(result.reconciliations[0]).toMatchObject({
      id: 'rec-1',
      reason: 'ambiguous_settlement_identity',
      status: 'pending',
      transfer: {
        id: 'tr-1',
        status: 'accepted',
        recipient: { id: 'u-2', name: 'Binh', email: 'b@prime.dev' },
      },
      booking: {
        id: 'b-1',
        status: 'paid',
        user: { id: 'u-1', name: 'Anh', email: 'a@prime.dev' },
      },
      payment: { id: 'pay-1', method: 'momo', amount: 125000 },
    });
  });

  it('passes the status filter into the where clause', async () => {
    const { service, repository } = harness();

    await service.getAdminReconciliations({ status: 'resolved' });

    expect(repository.getAdminReconciliations).toHaveBeenCalledWith({
      where: { status: 'resolved' },
      skip: 0,
      take: 20,
    });
  });

  it('returns one reconciliation detail', async () => {
    const { service } = harness({ reconciliationById: reconciliationRow() });

    const row = await service.getAdminReconciliation('rec-1');

    expect(row.id).toBe('rec-1');
    expect(row.payment.transactionRef).toBe('MOMO-123');
  });

  it('404s an unknown reconciliation id', async () => {
    const { service } = harness({ reconciliationById: null });

    await expect(service.getAdminReconciliation('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('resolves a pending row and records the note', async () => {
    const { service, repository } = harness({
      reconciliationById: reconciliationRow({
        status: 'resolved',
        resolutionNote: 'refunded manually via MoMo dashboard',
        resolvedAt: now,
      }),
    });

    const row = await service.resolveAdminReconciliation('rec-1', {
      note: 'refunded manually via MoMo dashboard',
    });

    expect(repository.resolveSettlementReconciliation).toHaveBeenCalledWith(
      'rec-1',
      'refunded manually via MoMo dashboard',
    );
    expect(row.status).toBe('resolved');
    expect(row.resolutionNote).toBe('refunded manually via MoMo dashboard');
  });

  it('409s when the conditional resolve matched 0 rows', async () => {
    const { service } = harness({
      reconciliationById: reconciliationRow({ status: 'resolved' }),
      resolveCount: 0,
    });

    await expect(
      service.resolveAdminReconciliation('rec-1', {}),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('404s a resolve for an unknown reconciliation id', async () => {
    const { service, repository } = harness({ reconciliationById: null });

    await expect(
      service.resolveAdminReconciliation('nope', {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.resolveSettlementReconciliation).not.toHaveBeenCalled();
  });
});
