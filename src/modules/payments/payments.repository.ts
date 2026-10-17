import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { Prisma } from 'src/generated/prisma/client';

/** Any Prisma client — the global one or a transaction client. */
type Db = Prisma.TransactionClient | PrismaService;

@Injectable()
export class PaymentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Service-owned transaction boundary: the callback gets a client to pass down. */
  withTransaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  findBookingById(id: string, client: Db = this.prisma) {
    return client.booking.findUnique({ where: { id } });
  }

  findLatestPendingBookingPayment(bookingId: string, client: Db = this.prisma) {
    return client.payment.findFirst({
      where: { bookingId, kind: 'booking', status: 'pending' },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
  }

  updatePayment(
    id: string,
    data: Prisma.PaymentUpdateInput,
    client: Db = this.prisma,
  ) {
    return client.payment.update({ where: { id }, data });
  }

  createPayment(
    data: Prisma.PaymentUncheckedCreateInput,
    client: Db = this.prisma,
  ) {
    return client.payment.create({ data });
  }

  markBookingPaid(bookingId: string, client: Db = this.prisma) {
    return client.booking.update({
      where: { id: bookingId },
      data: { status: 'paid' },
    });
  }
}
