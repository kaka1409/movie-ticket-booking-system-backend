import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from 'src/generated/prisma/client';
import { PaymentsRepository } from '../payments.repository';
import { UpdatePaymentMethodDto } from '../dto/update-payment-method.dto';
import { AdminGetRefundsDto } from '../dto/admin-get-refunds.dto';
import { AdminGetReconciliationsDto } from '../dto/admin-get-reconciliations.dto';
import { ResolveReconciliationDto } from '../dto/resolve-reconciliation.dto';
import { AdminPaymentMethodResponseSchema } from '../schemas/admin-payment-method.response.schema';
import { AdminRefundResponseSchema } from '../schemas/admin-refund.response.schema';
import { AdminReconciliationResponseSchema } from '../schemas/admin-reconciliation.response.schema';
import { toAdminRefund } from '../mappers/admin-refund.mapper';
import { toAdminReconciliation } from '../mappers/admin-reconciliation.mapper';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';
import { PaymentMethod } from 'src/generated/prisma/client';
import { PaymentGatewayRegistry } from '../gateways/gateway.registry';
import { pickLocaleText, resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly paymentsRepository: PaymentsRepository,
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

  /**
   * Patch the catalog row (labels, ordering, on/off switch). `isActive=false`
   * takes the method off sale — the runtime adapter still decides whether it
   * can ever be enabled. Invalidates `payment-methods` so cached catalog reads
   * pick the change up.
   */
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

  // ─── Admin refunds ─────────────────────────────────────────────

  /** Admin refund table: obligations newest-first, optional status filter. */
  async getAdminRefunds(query: AdminGetRefundsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.RefundWhereInput = query.status
      ? { status: query.status }
      : {};

    const [rows, total] = await Promise.all([
      this.paymentsRepository.getAdminRefunds({
        where,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.paymentsRepository.countAdminRefunds(where),
    ]);

    const totalPages = Math.ceil(total / limit);
    return {
      refunds: rows.map((row) =>
        AdminRefundResponseSchema.parse(toAdminRefund(row)),
      ),
      pagination: {
        total,
        totalPages,
        page,
        limit,
        hasNextPage: page < totalPages,
      },
    };
  }

  async getAdminRefund(id: string) {
    const row = await this.paymentsRepository.getAdminRefundById(id);
    if (!row) {
      throw new NotFoundException(`Refund ${id} not found`);
    }
    return AdminRefundResponseSchema.parse(toAdminRefund(row));
  }

  /**
   * Requeue a terminally `failed` refund for the outbox worker. The flip is
   * conditional (`status = 'failed'` inside the WHERE), so a refund that is
   * pending/processing/succeeded — or one a racing retry already moved —
   * answers 409 instead of being rewritten.
   */
  async retryAdminRefund(id: string) {
    const existing = await this.paymentsRepository.getAdminRefundById(id);
    if (!existing) {
      throw new NotFoundException(`Refund ${id} not found`);
    }
    const result = await this.paymentsRepository.retryFailedRefund(id);
    if (result.count === 0) {
      throw new AppException({
        code: ERROR_CODES.CONFLICT,
        message: 'Only a failed refund can be retried',
        status: HttpStatus.CONFLICT,
      });
    }
    const row = await this.paymentsRepository.getAdminRefundById(id);
    this.logger.log(`refund retry queued: refund=${id}`);
    // The row exists — we just flipped it — so the re-read cannot be null.
    return AdminRefundResponseSchema.parse(toAdminRefund(row!));
  }

  // ─── Admin settlement reconciliations ────────────────────────────────

  /**
   * Operator queue for obligations whose refund target could not be proven.
   * Oldest first — the longest-waiting deal is the one to look at.
   */
  async getAdminReconciliations(query: AdminGetReconciliationsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.SettlementReconciliationWhereInput = query.status
      ? { status: query.status }
      : {};

    const [rows, total] = await Promise.all([
      this.paymentsRepository.getAdminReconciliations({
        where,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.paymentsRepository.countAdminReconciliations(where),
    ]);

    const totalPages = Math.ceil(total / limit);
    return {
      reconciliations: rows.map((row) =>
        AdminReconciliationResponseSchema.parse(toAdminReconciliation(row)),
      ),
      pagination: {
        total,
        totalPages,
        page,
        limit,
        hasNextPage: page < totalPages,
      },
    };
  }

  async getAdminReconciliation(id: string) {
    const row = await this.paymentsRepository.getAdminReconciliationById(id);
    if (!row) {
      throw new NotFoundException(`Settlement reconciliation ${id} not found`);
    }
    return AdminReconciliationResponseSchema.parse(toAdminReconciliation(row));
  }

  /**
   * Mark an obligation resolved after the operator settled it by hand
   * (manual refund, kept funds, …). The flip is conditional on still-
   * `pending`, so a double-submit answers 409 and `resolved` rows keep
   * their note/timestamp as audit.
   */
  async resolveAdminReconciliation(id: string, dto: ResolveReconciliationDto) {
    const existing =
      await this.paymentsRepository.getAdminReconciliationById(id);
    if (!existing) {
      throw new NotFoundException(`Settlement reconciliation ${id} not found`);
    }
    const result =
      await this.paymentsRepository.resolveSettlementReconciliation(
        id,
        dto.note ?? null,
      );
    if (result.count === 0) {
      throw new AppException({
        code: ERROR_CODES.CONFLICT,
        message: 'Reconciliation is already resolved',
        status: HttpStatus.CONFLICT,
      });
    }
    const row = await this.paymentsRepository.getAdminReconciliationById(id);
    this.logger.log(`settlement reconciliation resolved: id=${id}`);
    // The row exists — we just flipped it — so the re-read cannot be null.
    return AdminReconciliationResponseSchema.parse(toAdminReconciliation(row!));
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
}
