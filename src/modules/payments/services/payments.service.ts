import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PaymentsRepository } from '../payments.repository';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { randomPaymentFailReason } from 'src/common/constants/booking';
import { UpdatePaymentMethodDto } from '../dto/update-payment-method.dto';
import { AdminPaymentMethodResponseSchema } from '../schemas/admin-payment-method.response.schema';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';
import { isShowtimeInFuture } from 'src/common/utils/showtime-time';
import {
  PaymentMethod,
  type PaymentFailReason,
} from 'src/generated/prisma/client';
import { TicketsService } from '../../tickets/services/tickets.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { PaymentGatewayRegistry } from '../gateways/gateway.registry';
import { pickLocaleText, resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import { NotPayableError } from '../errors/not-payable.error';
import type { PayResult } from '../interfaces/pay-result.interface';

type SettleAttempt =
  | { kind: 'success'; transactionRef: string; ticketId: string }
  | { kind: 'failed'; reason: PaymentFailReason }
  /** Another request consumed the pending attempt row without settling. */
  | { kind: 'contended' }
  /** The settle guard refused (already paid, or the window closed). */
  | { kind: 'not-payable' };

interface SettleParams {
  bookingId: string;
  userId: string;
  method: PaymentMethod;
  amount: number;
  isSuccess: boolean;
  transactionRef: string | null;
  reason: PaymentFailReason | null;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly paymentsRepository: PaymentsRepository,
    private readonly ticketsService: TicketsService,
    private readonly notificationsService: NotificationsService,
    private readonly gatewayRegistry: PaymentGatewayRegistry,
    private readonly cacheInvalidation: CacheInvalidationService,
  ) {}

  /**
   * Display catalog (contract §4.5), ordered by `sort_order`. A row only exists
   * for a method the contract knows; `enabled` is decided at runtime — the DB
   * switch can take a method off sale but never put an absent adapter on it.
   */
  async getAllPaymentMethods(lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const rows = await this.paymentsRepository.getPaymentMethodOptions();
    return rows.map((row) => ({
      id: row.id,
      name: pickLocaleText(row.nameEn, row.nameVi, locale),
      description: pickLocaleText(row.descriptionEn, row.descriptionVi, locale),
      // `false` means "coming soon": still listed, never selectable.
      enabled: row.isActive && this.gatewayRegistry.isEnabled(row.id),
    }));
  }

  // ─── Admin management (payment method catalog) ────────────────

  /** Admin table: every row incl. disabled ones + the adapter env state. */
  async getAdminPaymentMethods() {
    const rows = await this.paymentsRepository.getPaymentMethodOptions();

    return rows.map((row) =>
      AdminPaymentMethodResponseSchema.parse({
        ...row,
        nameVi: row.nameVi,
        descriptionEn: row.descriptionEn,
        descriptionVi: row.descriptionVi,
        adapterEnabled: this.gatewayRegistry.isEnabled(row.id),
      }),
    );
  }

  async updatePaymentMethod(id: string, dto: UpdatePaymentMethodDto) {
    await this.requirePaymentMethod(id);
    const updated = await this.paymentsRepository.updatePaymentMethodOptionById(
      id,
      {
        ...(dto.nameEn !== undefined && { nameEn: dto.nameEn }),
        ...(dto.nameVi !== undefined && { nameVi: dto.nameVi }),
        ...(dto.descriptionEn !== undefined && {
          descriptionEn: dto.descriptionEn,
        }),
        ...(dto.descriptionVi !== undefined && {
          descriptionVi: dto.descriptionVi,
        }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    );

    await this.cacheInvalidation.invalidateNamespaces('payment-methods');
    this.logger.log(
      `payment method updated: id=${id} active=${updated.isActive}`,
    );

    return AdminPaymentMethodResponseSchema.parse({
      ...updated,
      nameVi: updated.nameVi,
      descriptionEn: updated.descriptionEn,
      descriptionVi: updated.descriptionVi,
      adapterEnabled: this.gatewayRegistry.isEnabled(updated.id),
    });
  }

  /**
   * `PaymentMethodOption.id` IS the `PaymentMethod` enum (not a UUID): an
   * unknown or non-enum param is a clean 404 instead of a Prisma cast error.
   */
  private async requirePaymentMethod(id: string) {
    if (!(Object.values(PaymentMethod) as string[]).includes(id)) {
      throw new NotFoundException(`Payment method ${id} not found`);
    }

    const row = await this.paymentsRepository.getPaymentMethodOptionById(id);
    if (!row) {
      throw new NotFoundException(`Payment method ${id} not found`);
    }
    return row;
  }

  /**
   * True while the simulated adapter serves charges. The app uses it to decide
   * whether the demo controls are offered, instead of probing `/simulate`.
   */
  get isDemoMode(): boolean {
    return this.gatewayRegistry.isSimulated;
  }

  /**
   * Simulated pay (§4.10). The DB decides, never a read-then-write:
   * `claimPendingPayment` picks the one request that may write the outcome,
   * `settlePendingBooking` flips `pending → paid` only while the window is
   * open (compared in SQL) and clears `expiresAt`. The loser rolls back and
   * replays the settled result, so a double submit is idempotent instead of a
   * bare 409. Selling stops when the film starts (same rule as booking).
   */
  async payBooking(
    userId: string,
    bookingId: string,
    method: PaymentMethod,
  ): Promise<PayResult> {
    const booking = await this.paymentsRepository.getBookingById(bookingId);

    if (!booking || booking.userId !== userId) {
      throw new NotFoundException('Booking not found');
    }

    // F4: a second click on the same booking replays what was settled.
    if (booking.status === 'paid') return this.replaySettled(bookingId);
    if (booking.status !== 'pending') {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: 'Booking is not payable',
        status: HttpStatus.CONFLICT,
      });
    }

    // F3: the ticket window opens at start, so selling stops there.
    if (!isShowtimeInFuture(booking.showtime)) {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: 'Showtime has already started',
        status: HttpStatus.CONFLICT,
      });
    }

    const amount = Number(booking.totalPrice);
    const isSuccess = Math.random() < 0.5;
    const transactionRef = isSuccess
      ? this.generatePaymentTransactionRef()
      : null;
    const reason = isSuccess ? null : randomPaymentFailReason();

    const params: SettleParams = {
      bookingId,
      userId,
      method,
      amount,
      isSuccess,
      transactionRef,
      reason,
    };

    let attempt = await this.settleOnce(params);
    // A concurrent submit consumed the pending row without settling: one
    // retry creates a fresh attempt row and tries again.
    if (attempt.kind === 'contended') {
      attempt = await this.settleOnce(params);
    }

    if (attempt.kind === 'failed') {
      this.logger.warn(
        `payment failed: booking=${bookingId} user=${userId} amount=${amount} method=${method} reason=${attempt.reason}`,
      );
      // After the attempt row is committed as `failed`: the user has to know
      // the money did not move before the hold expires.
      void this.notificationsService.notifyPaymentFailed({ userId, bookingId });
      return { status: 'failed', transactionRef: null, reason: attempt.reason };
    }

    if (attempt.kind === 'success') {
      // Money moved: keep the transaction ref next to the actor, because a
      // later retry settles a *new* row and this ref would otherwise vanish.
      this.logger.log(
        `payment success: booking=${bookingId} user=${userId} amount=${amount} method=${method} ref=${attempt.transactionRef}`,
      );
      // Fire-and-forget, after commit: a notification failure must never
      // affect the settled payment.
      void this.notificationsService.notifyPaymentSuccess({
        userId,
        ticketId: attempt.ticketId,
      });
      return {
        status: 'success',
        transactionRef: attempt.transactionRef,
        reason: null,
      };
    }

    // Still contended after a retry: another attempt is in flight. Not the
    // booking's fault, so do not pretend the window closed.
    if (attempt.kind === 'contended') {
      throw new AppException({
        code: ERROR_CODES.INVALID_STATE,
        message: 'Another payment attempt is in progress, please retry',
        status: HttpStatus.CONFLICT,
      });
    }

    // Settle refused: the booking was paid or the window closed while we tried.
    return this.resolveUnsettled(bookingId);
  }

  /**
   * One transaction: ensure an attempt row → claim it → flip the booking →
   * mint the ticket. `NotPayableError` rolls everything back.
   */
  private async settleOnce(params: SettleParams): Promise<SettleAttempt> {
    const { bookingId, userId, method, amount, isSuccess } = params;
    try {
      return await this.paymentsRepository.withTransaction(async (tx) => {
        const pending =
          (await this.paymentsRepository.getLatestPendingBookingPayment(
            bookingId,
            tx,
          )) ??
          (await this.paymentsRepository.createPayment(
            {
              bookingId,
              method,
              amount,
              status: 'pending',
              kind: 'booking',
            },
            tx,
          ));

        const claimed = await this.paymentsRepository.claimPendingPayment(
          pending.id,
          {
            method,
            status: isSuccess ? 'success' : 'failed',
            transactionRef: params.transactionRef,
            reason: params.reason,
          },
          tx,
        );
        // Another request owns this attempt row: roll back and look again.
        if (claimed.count === 0) return { kind: 'contended' };
        if (!isSuccess) return { kind: 'failed', reason: params.reason! };

        const settled = await this.paymentsRepository.settlePendingBooking(
          bookingId,
          new Date(),
          tx,
        );
        if (settled.count === 0) throw new NotPayableError();

        const ticket = await this.ticketsService.issueTicketForPaidBooking(
          bookingId,
          userId,
          tx,
        );
        return {
          kind: 'success',
          transactionRef: params.transactionRef!,
          ticketId: ticket.id,
        };
      });
    } catch (error) {
      if (error instanceof NotPayableError) return { kind: 'not-payable' };
      throw error;
    }
  }

  /** Paid elsewhere → idempotent success; open window is impossible here. */
  private async resolveUnsettled(bookingId: string): Promise<PayResult> {
    const current = await this.paymentsRepository.getBookingById(bookingId);

    if (current?.status === 'paid') return this.replaySettled(bookingId);

    if (current?.status === 'pending') {
      throw new AppException({
        code: ERROR_CODES.BOOKING_EXPIRED,
        message: 'Payment window has expired',
        status: HttpStatus.CONFLICT,
      });
    }

    throw new AppException({
      code: ERROR_CODES.INVALID_STATE,
      message: 'Booking is not payable',
      status: HttpStatus.CONFLICT,
    });
  }

  /** Replay the settled payment so a retried submit is not an error. */
  private async replaySettled(bookingId: string): Promise<PayResult> {
    const settled =
      await this.paymentsRepository.getLatestSuccessfulBookingPayment(
        bookingId,
      );
    return {
      status: 'success',
      transactionRef: settled?.transactionRef ?? null,
      reason: null,
    };
  }

  private generatePaymentTransactionRef(): string {
    return `PS-${crypto.randomBytes(6).toString('base64url').toUpperCase().slice(0, 8)}`;
  }
}
