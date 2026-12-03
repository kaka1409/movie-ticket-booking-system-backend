import { NotFoundException } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { ComboService } from './combo.service';
import type { ComboRepository } from './combo.repository';
import type { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/common/cache/cache-invalidation.service', () => ({
  CacheInvalidationService: class CacheInvalidationService {
    invalidateNamespaces = () => Promise.resolve();
  },
}));

const COMBO_ID = 'combo-1';

function comboRow(overrides: Record<string, unknown> = {}) {
  return {
    id: COMBO_ID,
    name: 'Couple Combo',
    nameVi: 'Combo Đôi',
    description: 'Popcorn + 2 drinks',
    descriptionVi: 'Bỏng ngô + 2 nước',
    price: '150000',
    image: 'https://img/combo.jpg',
    tag: 'Popular',
    isActive: true,
    _count: { bookings: 4 },
    ...overrides,
  };
}

function harness(options: {
  activeRows?: Record<string, unknown>[];
  adminRows?: Record<string, unknown>[];
  byId?: Record<string, unknown> | null;
  bookingCount?: number;
  created?: Record<string, unknown>;
  updated?: Record<string, unknown>;
}) {
  const calls: Record<string, unknown[]> = {
    getActiveCombos: [],
    getCombos: [],
    getById: [],
    getBookingComboCount: [],
    createCombo: [],
    updateComboById: [],
    deleteComboById: [],
    invalidate: [],
  };

  const repository = {
    getActiveCombos: () => {
      calls.getActiveCombos.push(true);
      return Promise.resolve(options.activeRows ?? [comboRow()]);
    },
    getCombos: () => Promise.resolve(options.adminRows ?? [comboRow()]),
    getById: (id: string) => {
      calls.getById.push(id);
      return Promise.resolve(
        options.byId === undefined
          ? comboRow({ _count: { bookings: 4 } })
          : options.byId,
      );
    },
    getBookingComboCount: (id: string) => {
      calls.getBookingComboCount.push(id);
      return Promise.resolve(options.bookingCount ?? 0);
    },
    createCombo: (data: Record<string, unknown>) => {
      calls.createCombo.push(data);
      return Promise.resolve(
        options.created ?? {
          id: 'combo-new',
          name: 'Solo Combo',
          nameVi: null,
          description: null,
          descriptionVi: null,
          price: '80000',
          image: null,
          tag: null,
          isActive: true,
        },
      );
    },
    updateComboById: (id: string, data: Record<string, unknown>) => {
      calls.updateComboById.push({ id, data });
      return Promise.resolve(
        options.updated ?? comboRow({ isActive: false, price: '140000' }),
      );
    },
    deleteComboById: (id: string) => {
      calls.deleteComboById.push(id);
      return Promise.resolve({ id });
    },
  };

  const cacheInvalidation = {
    invalidateNamespaces: (...namespaces: string[]) => {
      calls.invalidate.push(namespaces);
      return Promise.resolve();
    },
  };

  const service = new ComboService(
    repository as unknown as ComboRepository,
    cacheInvalidation as unknown as CacheInvalidationService,
  );

  return { service, calls };
}

describe('ComboService.getAllCombos', () => {
  it('localizes name/description for lang=vn with EN fallback', async () => {
    const { service } = harness({
      activeRows: [
        comboRow(),
        comboRow({
          id: 'combo-2',
          name: 'Drink Only',
          nameVi: null,
          description: 'One soda',
          descriptionVi: null,
        }),
      ],
    });

    const result = await service.getAllCombos({ lang: 'vn' });

    expect(result[0]).toMatchObject({
      id: COMBO_ID,
      name: 'Combo Đôi',
      description: 'Bỏng ngô + 2 nước',
      price: 150000,
    });
    expect(result[1]).toMatchObject({
      name: 'Drink Only',
      description: 'One soda',
    });
  });
});

describe('ComboService.getAdminCombos', () => {
  it('maps _count.bookings onto bookingCount and Decimal price to number', async () => {
    const { service } = harness({});

    const result = await service.getAdminCombos();

    expect(result[0]).toMatchObject({
      id: COMBO_ID,
      bookingCount: 4,
      price: 150000,
      tag: 'Popular',
    });
    expect(result[0]).not.toHaveProperty('_count');
  });
});

describe('ComboService.createCombo', () => {
  it('nulls optional fields and reports bookingCount 0', async () => {
    const { service, calls } = harness({});

    const result = await service.createCombo({
      name: 'Solo Combo',
      price: 80000,
    });

    expect(calls.createCombo[0]).toEqual({
      name: 'Solo Combo',
      price: 80000,
      description: null,
      tag: null,
      image: null,
      nameVi: null,
      descriptionVi: null,
    });
    expect(result).toMatchObject({ id: 'combo-new', bookingCount: 0 });
    expect(calls.invalidate).toEqual([['combos']]);
  });
});

describe('ComboService.updateCombo', () => {
  it('404s on an unknown combo', async () => {
    const { service, calls } = harness({ byId: null });

    await expect(
      service.updateCombo(COMBO_ID, { name: 'X' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(calls.updateComboById).toHaveLength(0);
  });

  it('updates and returns the live booking count', async () => {
    const { service, calls } = harness({ bookingCount: 6 });

    const result = await service.updateCombo(COMBO_ID, {
      price: 140000,
      isActive: false,
    });

    expect(calls.updateComboById[0]).toEqual({
      id: COMBO_ID,
      data: { price: 140000, isActive: false },
    });
    expect(calls.getBookingComboCount).toEqual([COMBO_ID]);
    expect(result.bookingCount).toBe(6);
    expect(calls.invalidate).toEqual([['combos']]);
  });
});

describe('ComboService.deleteCombo', () => {
  it('404s on an unknown combo', async () => {
    const { service, calls } = harness({ byId: null });

    await expect(service.deleteCombo(COMBO_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(calls.deleteComboById).toHaveLength(0);
  });

  it('409 IN_USE while bookings still reference the combo', async () => {
    const { service, calls } = harness({ bookingCount: 2 });

    const error = (await service
      .deleteCombo(COMBO_ID)
      .catch((e: unknown) => e)) as AppException;

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.IN_USE);
    expect(error.getStatus()).toBe(409);
    expect(calls.deleteComboById).toHaveLength(0);
  });

  it('deletes an unreferenced combo', async () => {
    const { service, calls } = harness({ bookingCount: 0 });

    await expect(service.deleteCombo(COMBO_ID)).resolves.toEqual({
      id: COMBO_ID,
      deleted: true,
    });
    expect(calls.deleteComboById).toEqual([COMBO_ID]);
    expect(calls.invalidate).toEqual([['combos']]);
  });
});
