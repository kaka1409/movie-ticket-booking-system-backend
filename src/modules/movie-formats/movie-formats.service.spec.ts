import { NotFoundException } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { MovieFormatsService } from './movie-formats.service';
import type { MovieFormatsRepository } from './movie-formats.repository';
import type { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/common/cache/cache-invalidation.service', () => ({
  CacheInvalidationService: class CacheInvalidationService {
    invalidateNamespaces = () => Promise.resolve();
  },
}));

const FORMAT_ID = 'format-1';

function catalogRow(overrides: Record<string, unknown> = {}) {
  return {
    id: FORMAT_ID,
    name: '2D',
    nameVi: '2D',
    sortOrder: 1,
    isActive: true,
    _count: { showtimes: 40 },
    ...overrides,
  };
}

function lookupRow(overrides: Record<string, unknown> = {}) {
  return { id: FORMAT_ID, name: '2D', nameVi: '2D', ...overrides };
}

function harness(options: {
  activeRows?: Record<string, unknown>[];
  adminRows?: Record<string, unknown>[];
  byId?: Record<string, unknown> | null;
  byName?: Record<string, unknown> | null;
  showtimeCount?: number;
  created?: Record<string, unknown>;
  updated?: Record<string, unknown>;
}) {
  const calls: Record<string, unknown[]> = {
    getActiveFormats: [],
    getFormats: [],
    getById: [],
    getByName: [],
    getShowtimeCount: [],
    createFormat: [],
    updateFormatById: [],
    deleteFormatById: [],
    invalidate: [],
  };

  const repository = {
    getActiveFormats: () => {
      calls.getActiveFormats.push(true);
      return Promise.resolve(options.activeRows ?? [lookupRow()]);
    },
    getFormats: () => Promise.resolve(options.adminRows ?? [catalogRow()]),
    getById: (id: string) => {
      calls.getById.push(id);
      return Promise.resolve(
        options.byId === undefined ? catalogRow() : options.byId,
      );
    },
    getByName: (name: string) => {
      calls.getByName.push(name);
      return Promise.resolve(options.byName ?? null);
    },
    getShowtimeCount: (id: string) => {
      calls.getShowtimeCount.push(id);
      return Promise.resolve(options.showtimeCount ?? 0);
    },
    createFormat: (data: Record<string, unknown>) => {
      calls.createFormat.push(data);
      return Promise.resolve(
        options.created ?? {
          id: 'format-new',
          name: '4DX',
          nameVi: null,
          sortOrder: 3,
          isActive: true,
        },
      );
    },
    updateFormatById: (id: string, data: Record<string, unknown>) => {
      calls.updateFormatById.push({ id, data });
      return Promise.resolve(
        options.updated ?? {
          id,
          name: '2D',
          nameVi: '2D',
          sortOrder: 1,
          isActive: false,
        },
      );
    },
    deleteFormatById: (id: string) => {
      calls.deleteFormatById.push(id);
      return Promise.resolve({ id });
    },
  };

  const cacheInvalidation = {
    invalidateNamespaces: (...namespaces: string[]) => {
      calls.invalidate.push(namespaces);
      return Promise.resolve();
    },
  };

  const service = new MovieFormatsService(
    repository as unknown as MovieFormatsRepository,
    cacheInvalidation as unknown as CacheInvalidationService,
  );

  return { service, calls };
}

describe('MovieFormatsService.getActiveFormats', () => {
  it('maps rows through the locale schema', async () => {
    const { service } = harness({
      activeRows: [
        lookupRow(),
        lookupRow({ id: 'format-2', name: '3D', nameVi: '3D Phụ đề' }),
      ],
    });

    await expect(service.getActiveFormats('vn')).resolves.toEqual([
      { id: FORMAT_ID, name: '2D' },
      { id: 'format-2', name: '3D Phụ đề' },
    ]);
  });
});

describe('MovieFormatsService.getAdminFormats', () => {
  it('maps _count.showtimes onto showtimeCount', async () => {
    const { service } = harness({});

    const result = await service.getAdminFormats();

    expect(result).toEqual([
      {
        id: FORMAT_ID,
        name: '2D',
        nameVi: '2D',
        sortOrder: 1,
        isActive: true,
        showtimeCount: 40,
      },
    ]);
  });
});

describe('MovieFormatsService.createFormat', () => {
  it('rejects a duplicate name with 409 before writing', async () => {
    const { service, calls } = harness({ byName: catalogRow() });

    const error = (await service
      .createFormat({ name: '2D' })
      .catch((e: unknown) => e)) as AppException;

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.CONFLICT);
    expect(error.getStatus()).toBe(409);
    expect(calls.createFormat).toHaveLength(0);
  });

  it('creates when the name is free', async () => {
    const { service, calls } = harness({ byName: null });

    const result = await service.createFormat({
      name: '4DX',
    });

    expect(calls.createFormat[0]).toEqual({ name: '4DX' });
    expect(result).toMatchObject({ id: 'format-new', showtimeCount: 0 });
    expect(calls.invalidate).toEqual([['formats', 'showtimes']]);
  });
});

describe('MovieFormatsService.updateFormat', () => {
  it('404s on an unknown id', async () => {
    const { service, calls } = harness({ byId: null });

    await expect(
      service.updateFormat(FORMAT_ID, { name: 'X' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(calls.updateFormatById).toHaveLength(0);
  });

  it('skips the uniqueness check when the name is unchanged', async () => {
    const { service, calls } = harness({ byName: catalogRow() });

    await service.updateFormat(FORMAT_ID, {
      name: '2D',
      isActive: false,
    });

    expect(calls.getByName).toHaveLength(0);
    expect(calls.updateFormatById[0]).toEqual({
      id: FORMAT_ID,
      data: { name: '2D', isActive: false },
    });
  });

  it('409s when renaming onto another format', async () => {
    const { service, calls } = harness({
      byName: catalogRow({ id: 'format-other' }),
    });

    const error = (await service
      .updateFormat(FORMAT_ID, { name: '3D' })
      .catch((e: unknown) => e)) as AppException;

    expect(error.code).toBe(ERROR_CODES.CONFLICT);
    expect(error.getStatus()).toBe(409);
    expect(calls.updateFormatById).toHaveLength(0);
  });
});

describe('MovieFormatsService.deleteFormat', () => {
  it('404s on an unknown id', async () => {
    const { service, calls } = harness({ byId: null });

    await expect(service.deleteFormat(FORMAT_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(calls.deleteFormatById).toHaveLength(0);
  });

  it('409 IN_USE while showtimes still use the format', async () => {
    const { service, calls } = harness({ showtimeCount: 3 });

    const error = (await service
      .deleteFormat(FORMAT_ID)
      .catch((e: unknown) => e)) as AppException;

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.IN_USE);
    expect(error.getStatus()).toBe(409);
    expect(calls.deleteFormatById).toHaveLength(0);
  });

  it('deletes an unused format and invalidates formats + showtimes', async () => {
    const { service, calls } = harness({ showtimeCount: 0 });

    await expect(service.deleteFormat(FORMAT_ID)).resolves.toEqual({
      id: FORMAT_ID,
      deleted: true,
    });
    expect(calls.deleteFormatById).toEqual([FORMAT_ID]);
    expect(calls.invalidate).toEqual([['formats', 'showtimes']]);
  });
});
