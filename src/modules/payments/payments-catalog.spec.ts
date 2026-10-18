import { PaymentsService } from './payments.service';

// PrismaService pulls the ESM-only pg adapter — mock it away (same trick as
// ticket-refund.service.spec); the catalog never touches the DB.
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
// Cut the tickets→seats→redis ESM chain: the catalog never touches it.
jest.mock('../tickets/services/tickets.service', () => ({
  TicketsService: class TicketsService {},
}));
// The catalog never produces notifications either.
jest.mock('../notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));

describe('PaymentsService.getAllPaymentMethods', () => {
  const service = new PaymentsService({} as never, {} as never, {} as never);

  it('returns English labels by default', () => {
    expect(service.getAllPaymentMethods()).toEqual([
      { id: 'vnpay', name: 'VNPAY', description: 'Bank Transfer' },
      { id: 'momo', name: 'MoMo E-Wallet', description: 'Fast & Secure' },
    ]);
  });

  it('returns Vietnamese labels for vn', () => {
    expect(service.getAllPaymentMethods('vn')).toEqual([
      { id: 'vnpay', name: 'VNPAY', description: 'Chuyển khoản ngân hàng' },
      { id: 'momo', name: 'Ví MoMo', description: 'Nhanh & an toàn' },
    ]);
  });
});
