import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PaymentsRepository } from '../payments.repository';
import { UpdatePaymentMethodDto } from '../dto/update-payment-method.dto';
import { AdminPaymentMethodResponseSchema } from '../schemas/admin-payment-method.response.schema';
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
