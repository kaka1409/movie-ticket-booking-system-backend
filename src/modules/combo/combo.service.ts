import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ComboRepository } from './combo.repository';
import { LangQueryDto } from 'src/common/dto/lang-query.dto';
import { resolveLocale } from 'src/common/utils/locale';
import { makeComboResponseSchema } from './schemas/combo.response.schema';
import { AdminComboResponseSchema } from './schemas/admin-combo.response.schema';
import { CreateComboDto } from './dto/create-combo.dto';
import { UpdateComboDto } from './dto/update-combo.dto';
import { requireNotInUse } from 'src/modules/food/utils/snack-in-use.util';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

@Injectable()
export class ComboService {
  private readonly logger = new Logger(ComboService.name);

  constructor(
    private readonly comboRepository: ComboRepository,
    private readonly cacheInvalidation: CacheInvalidationService,
  ) {}

  async getAllCombos(query: LangQueryDto) {
    const combos = await this.comboRepository.getActiveCombos();
    return makeComboResponseSchema(resolveLocale(query.lang))
      .array()
      .parse(combos);
  }

  // ─── Admin management ─────────────────────────────────────────

  async getAdminCombos() {
    const combos = await this.comboRepository.getCombos();

    return Promise.all(
      combos.map(async (combo) =>
        AdminComboResponseSchema.parse({
          ...combo,
          price: Number(combo.price),
          bookingCount: await this.comboRepository.getBookingComboCount(
            combo.id,
          ),
        }),
      ),
    );
  }

  async createCombo(dto: CreateComboDto) {
    const created = await this.comboRepository.createCombo({
      name: dto.name,
      price: dto.price,
      description: dto.description ?? null,
      tag: dto.tag ?? null,
      image: dto.image ?? null,
      nameVi: dto.nameVi ?? null,
      descriptionVi: dto.descriptionVi ?? null,
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    await this.invalidateComboNamespace();
    this.logger.log(`combo created: id=${created.id} name=${created.name}`);

    return AdminComboResponseSchema.parse({
      ...created,
      price: Number(created.price),
      bookingCount: 0,
    });
  }

  async updateCombo(id: string, dto: UpdateComboDto) {
    const combo = await this.requireCombo(id);

    const updated = await this.comboRepository.updateComboById(id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.descriptionVi !== undefined && {
        descriptionVi: dto.descriptionVi,
      }),
      ...(dto.price !== undefined && { price: dto.price }),
      ...(dto.image !== undefined && { image: dto.image }),
      ...(dto.tag !== undefined && { tag: dto.tag }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    });

    await this.invalidateComboNamespace();
    this.logger.log(
      `combo updated: id=${id} name=${combo.name} active=${updated.isActive}`,
    );

    return AdminComboResponseSchema.parse({
      ...updated,
      price: Number(updated.price),
      bookingCount: await this.comboRepository.getBookingComboCount(id),
    });
  }

  async deleteCombo(id: string) {
    const combo = await this.requireCombo(id);

    const bookings = await this.comboRepository.getBookingComboCount(id);
    requireNotInUse(bookings, 'Combo');

    await this.comboRepository.deleteComboById(id);
    await this.invalidateComboNamespace();
    this.logger.log(`combo deleted: id=${id} name=${combo.name}`);

    return { id, deleted: true };
  }

  // ─── helpers ─────────────────────────────────────────────────

  private async requireCombo(id: string) {
    const combo = await this.comboRepository.getById(id);
    if (!combo) {
      throw new NotFoundException(`Combo with id ${id} not found`);
    }
    return combo;
  }

  private invalidateComboNamespace(): Promise<void> {
    return this.cacheInvalidation.invalidateNamespaces('combos');
  }
}
