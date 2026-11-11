import { NotFoundException } from '@nestjs/common';
import type { PaymentMethodOption } from 'src/generated/prisma/client';
import type { PaymentsRepository } from '../payments.repository';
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

  return { service, patched, invalidated };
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
