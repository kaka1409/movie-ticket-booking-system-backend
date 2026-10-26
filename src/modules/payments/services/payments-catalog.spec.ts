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
// Cut the tickets→seats→redis ESM chain: the catalog never touches it.
jest.mock('../../tickets/services/tickets.service', () => ({
  TicketsService: class TicketsService {},
}));
// The catalog never produces notifications either.
jest.mock('../../notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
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

function makeService(
  rows: PaymentMethodOption[],
  isEnabled: (method: string) => boolean,
) {
  const repository = {
    getPaymentMethodOptions: jest.fn().mockResolvedValue(rows),
  } as unknown as PaymentsRepository;

  return new PaymentsService(
    repository,
    {} as never,
    {} as never,
    { isEnabled } as never,
    { invalidateNamespaces: () => Promise.resolve() } as never,
  );
}

describe('PaymentsService.getAllPaymentMethods', () => {
  it('returns English labels by default, in catalog order', async () => {
    const service = makeService(ROWS, () => true);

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
    const service = makeService(ROWS, () => true);

    const methods = await service.getAllPaymentMethods('vn');

    expect(methods.map((method) => [method.id, method.name])).toEqual([
      ['simulated', 'Thanh toán mô phỏng'],
      ['momo', 'Ví MoMo'],
      ['vnpay', 'VNPAY'],
    ]);
    expect(methods[2].description).toBe('Chuyển khoản ngân hàng');
  });

  it('falls back to English when the Vietnamese label is missing', async () => {
    const service = makeService(
      [row({ id: 'momo', nameEn: 'MoMo E-Wallet', nameVi: null })],
      () => true,
    );

    const [method] = await service.getAllPaymentMethods('vn');

    expect(method.name).toBe('MoMo E-Wallet');
  });

  it('lists a disabled method instead of hiding it (coming soon)', async () => {
    const service = makeService(ROWS, (method) => method === 'simulated');

    const methods = await service.getAllPaymentMethods();

    expect(methods.map((method) => [method.id, method.enabled])).toEqual([
      ['simulated', true],
      ['momo', false],
      ['vnpay', false],
    ]);
  });

  it('turns a method off when the operator deactivates the row', async () => {
    const service = makeService(
      [row({ id: 'simulated', isActive: false })],
      () => true,
    );

    const [method] = await service.getAllPaymentMethods();

    expect(method.enabled).toBe(false);
  });
});
