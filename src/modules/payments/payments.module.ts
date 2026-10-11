import { Module } from '@nestjs/common';
import { PaymentMethodsController } from './payment-methods.controller';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { TicketsModule } from '../tickets/tickets.module';

@Module({
  // One-way: payments needs ticket issuance; tickets never imports back
  // (modification money rows go through Prisma directly — see TicketsModule).
  imports: [TicketsModule],
  controllers: [PaymentMethodsController, PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
