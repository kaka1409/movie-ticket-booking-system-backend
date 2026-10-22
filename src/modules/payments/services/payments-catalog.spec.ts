import { PaymentsService } from './payments.service';

// PrismaService pulls the ESM-only pg adapter — mock it away (same trick as
// ticket-refund.service.spec); the catalog never touches the DB.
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

describe('PaymentsService.getAllPaymentMethods', () => {
  const service = new PaymentsService(
    {} as never,
    {} as never,
    {} as never,
    { isEnabled: () => true } as never,
  );

  it('returns English labels by default', () => {
    expect(service.getAllPaymentMethods()).toEqual([
      {
        id: 'vnpay',
        name: 'VNPAY',
        description: 'Bank Transfer',
        enabled: true,
      },
      {
        id: 'momo',
        name: 'MoMo E-Wallet',
        description: 'Fast & Secure',
        enabled: true,
      },
    ]);
  });

  it('returns Vietnamese labels for vn', () => {
    expect(service.getAllPaymentMethods('vn')).toEqual([
      {
        id: 'vnpay',
        name: 'VNPAY',
        description: 'Chuyển khoản ngân hàng',
        enabled: true,
      },
      {
        id: 'momo',
        name: 'Ví MoMo',
        description: 'Nhanh & an toàn',
        enabled: true,
      },
    ]);
  });

  it('marks a method disabled when no adapter can serve it', () => {
    const mixed = new PaymentsService(
      {} as never,
      {} as never,
      {} as never,
      { isEnabled: (method: string) => method === 'momo' } as never,
    );

    expect(mixed.getAllPaymentMethods().map((m) => [m.id, m.enabled])).toEqual([
      ['vnpay', false],
      ['momo', true],
    ]);
  });
});
