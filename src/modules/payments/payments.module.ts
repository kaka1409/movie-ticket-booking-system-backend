import { Module } from '@nestjs/common';
import { AdminPaymentMethodsController } from './controllers/admin-payment-methods.controller';
import { AdminReconciliationsController } from './controllers/admin-reconciliations.controller';
import { AdminRefundsController } from './controllers/admin-refunds.controller';
import { PaymentMethodsController } from './controllers/payment-methods.controller';
import { PaymentsController } from './controllers/payments.controller';
import { PaymentsIpnController } from './controllers/payments-ipn.controller';
import { PaymentsService } from './services/payments.service';
import { PaymentIntentService } from './services/payment-intent.service';
import { PaymentIpnService } from './services/payment-ipn.service';
import { RefundDispatchService } from './services/refund-dispatch.service';
import { EmailDispatchService } from './services/email-dispatch.service';
import { PaymentsRepository } from './payments.repository';
import { PaymentGatewayRegistry } from './gateways/gateway.registry';
import { MoMoGateway } from './gateways/momo.gateway';
import { VnpayGateway } from './gateways/vnpay.gateway';
import { SimulatedGateway } from './gateways/simulated.gateway';
import { TicketsModule } from '../tickets/tickets.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [
    TicketsModule,
    NotificationsModule,
    CacheModule,
    AdminReadAuthModule,
  ],
  // The IPN controller is registered before PaymentsController so the literal
  // `payments/ipn/:provider` route is matched before `payments/:bookingId/...`.
  controllers: [
    AdminPaymentMethodsController,
    AdminReconciliationsController,
    AdminRefundsController,
    PaymentMethodsController,
    PaymentsIpnController,
    PaymentsController,
  ],
  providers: [
    PaymentsService,
    PaymentIntentService,
    PaymentIpnService,
    RefundDispatchService,
    EmailDispatchService,
    PaymentsRepository,
    SimulatedGateway,
    MoMoGateway,
    VnpayGateway,
    PaymentGatewayRegistry,
  ],
  exports: [PaymentsService, PaymentIntentService, PaymentGatewayRegistry],
})
export class PaymentsModule {}
