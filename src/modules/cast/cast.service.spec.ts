import { NotFoundException } from '@nestjs/common';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CastService } from './cast.service';
import type { CastRepository } from './cast.repository';
import type { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';
import type { GetCastMembersDto } from './dto/get-cast-members.dto';

jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/common/cache/cache-invalidation.service', () => ({
  CacheInvalidationService: class CacheInvalidationService {
    invalidateNamespaces = () => Promise.resolve();
  },
}));

const MEMBER_ID = 'cast-1';
const MOVIE_ID = 'movie-1';
const SLUG = 'inception';

function memberRow(overrides: Record<string, unknown> = {}) {
  return {
    id: MEMBER_ID,
    name: 'Leonardo DiCaprio',
    imageUrl: 'https://img/leo.jpg',
    _count: { movies: 2 },
    ...overrides,
  };
}

function movieRow(overrides: Record<string, unknown> = {}) {
  return {
    id: MOVIE_ID,
    castMembers: [
      {
        castId: MEMBER_ID,
        roleName: 'Cobb',
        sortOrder: 0,
        castMember: { name: 'Leonardo DiCaprio', imageUrl: null },
      },
    ],
    ...overrides,
  };
}

function harness(options: {
  members?: Record<string, unknown>[];
  total?: number;
  memberById?: Record<string, unknown> | null;
  memberByName?: Record<string, unknown> | null;
  createResult?: Record<string, unknown>;
  createError?: Error;
  movieBySlug?: Record<string, unknown> | null;
  link?: Record<string, unknown> | null;
  addResult?: Record<string, unknown>;
  addError?: Error;
  updateResult?: Record<string, unknown>;
  deleteCount?: number;
}) {
  const calls: Record<string, unknown[]> = {
    getCastMembers: [],
    countCastMembers: [],
    getCastMemberById: [],
    getCastMemberByName: [],
    createCastMember: [],
    updateCastMemberById: [],
    deleteCastMemberById: [],
    getMovieCastBySlug: [],
    getMovieCastLink: [],
    addMovieCastRow: [],
    updateMovieCastRow: [],
    deleteMovieCastRow: [],
    invalidate: [],
  };

  const repository = {
    getCastMembers: (params: GetCastMembersDto) => {
      calls.getCastMembers.push(params);
      return Promise.resolve(options.members ?? [memberRow()]);
    },
    countCastMembers: (params: GetCastMembersDto) => {
      calls.countCastMembers.push(params);
      return Promise.resolve(options.total ?? 1);
    },
    getCastMemberById: (id: string) => {
      calls.getCastMemberById.push(id);
      return Promise.resolve(
        options.memberById === undefined ? memberRow() : options.memberById,
      );
    },
    getCastMemberByName: (name: string) => {
      calls.getCastMemberByName.push(name);
      return Promise.resolve(options.memberByName ?? null);
    },
    createCastMember: (data: Record<string, unknown>) => {
      calls.createCastMember.push(data);
      if (options.createError) return Promise.reject(options.createError);
      return Promise.resolve(
        options.createResult ?? memberRow({ _count: { movies: 0 } }),
      );
    },
    updateCastMemberById: (id: string, data: Record<string, unknown>) => {
      calls.updateCastMemberById.push({ id, data });
      return Promise.resolve(
        options.updateResult ??
          memberRow({ name: 'Leo', _count: { movies: 2 } }),
      );
    },
    deleteCastMemberById: (id: string) => {
      calls.deleteCastMemberById.push(id);
      return Promise.resolve({ id });
    },
    getMovieCastBySlug: (slug: string) => {
      calls.getMovieCastBySlug.push(slug);
      return Promise.resolve(
        options.movieBySlug === undefined ? movieRow() : options.movieBySlug,
      );
    },
    getMovieCastLink: (movieId: string, castId: string) => {
      calls.getMovieCastLink.push({ movieId, castId });
      return Promise.resolve(options.link ?? null);
    },
    addMovieCastRow: (
      movieId: string,
      castId: string,
      roleName: string | null,
    ) => {
      calls.addMovieCastRow.push({ movieId, castId, roleName });
      if (options.addError) return Promise.reject(options.addError);
      return Promise.resolve(
        options.addResult ?? {
          castId: MEMBER_ID,
          roleName: 'Cobb',
          sortOrder: 0,
          castMember: { name: 'Leonardo DiCaprio', imageUrl: null },
        },
      );
    },
    updateMovieCastRow: (movieId: string, castId: string, data: unknown) => {
      calls.updateMovieCastRow.push({ movieId, castId, data });
      return Promise.resolve(
        options.updateResult ?? {
          castId,
          roleName: 'Cobb II',
          sortOrder: 3,
          castMember: { name: 'Leo', imageUrl: null },
        },
      );
    },
    deleteMovieCastRow: (movieId: string, castId: string) => {
      calls.deleteMovieCastRow.push({ movieId, castId });
      return Promise.resolve({ count: options.deleteCount ?? 1 });
    },
  };

  const cacheInvalidation = {
    invalidateNamespaces: (...namespaces: string[]) => {
      calls.invalidate.push(namespaces);
      return Promise.resolve();
    },
  };

  const service = new CastService(
    repository as unknown as CastRepository,
    cacheInvalidation as unknown as CacheInvalidationService,
  );

  return { service, calls };
}

describe('CastService.getAdminCastMembers', () => {
  it('passes search/page/limit through and paginates', async () => {
    const { service, calls } = harness({ total: 45 });

    const result = await service.getAdminCastMembers({
      search: 'leo',
      page: 2,
      limit: 20,
    });

    expect(calls.getCastMembers[0]).toMatchObject({
      search: 'leo',
      page: 2,
      limit: 20,
    });
    expect(result.members[0]).toEqual({
      id: MEMBER_ID,
      name: 'Leonardo DiCaprio',
      imageUrl: 'https://img/leo.jpg',
      movieCount: 2,
    });
    expect(result.pagination).toEqual({
      total: 45,
      totalPages: 3,
      page: 2,
      limit: 20,
      hasNextPage: true,
    });
  });

  it('defaults page/limit when absent', async () => {
    const { service, calls } = harness({ total: 0 });

    const result = await service.getAdminCastMembers({});

    // Repository does its own Number() fallback; the service must not choke.
    expect(calls.getCastMembers[0]).toEqual({});
    expect(result.pagination).toMatchObject({ page: 1, limit: 20 });
  });
});

describe('CastService.createCastMember', () => {
  it('409s when the name already exists', async () => {
    const { service, calls } = harness({ memberByName: memberRow() });

    const error = (await service
      .createCastMember({ name: 'Leonardo DiCaprio' })
      .catch((e: unknown) => e)) as AppException;

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.CONFLICT);
    expect(error.getStatus()).toBe(409);
    expect(calls.createCastMember).toHaveLength(0);
  });

  it('maps a P2002 race on insert to the same 409', async () => {
    const { service } = harness({
      memberByName: null,
      createError: Object.assign(new Error('duplicate'), { code: 'P2002' }),
    });

    const error = (await service
      .createCastMember({ name: 'New Actor' })
      .catch((e: unknown) => e)) as AppException;

    expect(error.code).toBe(ERROR_CODES.CONFLICT);
    expect(error.getStatus()).toBe(409);
  });

  it('creates a member and invalidates movies', async () => {
    const { service, calls } = harness({ memberByName: null });

    const result = await service.createCastMember({
      name: 'New Actor',
      imageUrl: 'https://img/x.jpg',
    });

    expect(calls.createCastMember[0]).toEqual({
      name: 'New Actor',
      imageUrl: 'https://img/x.jpg',
    });
    expect(result.movieCount).toBe(0);
    expect(calls.invalidate).toEqual([['movies']]);
  });
});

describe('CastService.updateCastMember', () => {
  it('404s on an unknown member', async () => {
    const { service, calls } = harness({ memberById: null });

    await expect(
      service.updateCastMember(MEMBER_ID, { name: 'X' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(calls.updateCastMemberById).toHaveLength(0);
  });

  it('409s when renaming onto a different existing member', async () => {
    const { service, calls } = harness({
      memberByName: memberRow({ id: 'cast-other' }),
    });

    const error = (await service
      .updateCastMember(MEMBER_ID, {
        name: 'Someone Else',
      })
      .catch((e: unknown) => e)) as AppException;

    expect(error.code).toBe(ERROR_CODES.CONFLICT);
    expect(error.getStatus()).toBe(409);
    expect(calls.updateCastMemberById).toHaveLength(0);
  });

  it('allows keeping the same name (clash.id === id)', async () => {
    const { service } = harness({
      memberByName: memberRow({ id: MEMBER_ID }),
    });

    const result = await service.updateCastMember(MEMBER_ID, {
      name: 'Leonardo DiCaprio',
    });

    expect(result.name).toBe('Leo');
  });
});

describe('CastService.deleteCastMember', () => {
  it('404s on an unknown member', async () => {
    const { service } = harness({ memberById: null });

    await expect(service.deleteCastMember(MEMBER_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('409 IN_USE while linked to movies (no isActive to fall back on)', async () => {
    const { service, calls } = harness({
      memberById: memberRow({ _count: { movies: 2 } }),
    });

    const error = (await service
      .deleteCastMember(MEMBER_ID)
      .catch((e: unknown) => e)) as AppException;

    expect(error).toBeInstanceOf(AppException);
    expect(error.code).toBe(ERROR_CODES.IN_USE);
    expect(error.getStatus()).toBe(409);
    expect(calls.deleteCastMemberById).toHaveLength(0);
  });

  it('deletes an unlinked member', async () => {
    const { service, calls } = harness({
      memberById: memberRow({ _count: { movies: 0 } }),
    });

    await expect(service.deleteCastMember(MEMBER_ID)).resolves.toEqual({
      id: MEMBER_ID,
      deleted: true,
    });
    expect(calls.deleteCastMemberById).toEqual([MEMBER_ID]);
    expect(calls.invalidate).toEqual([['movies']]);
  });
});

describe('CastService.findOrCreateByName', () => {
  it('returns the existing member without writing', async () => {
    const { service, calls } = harness({
      memberByName: memberRow({ id: 'cast-existing' }),
    });

    await expect(
      service.findOrCreateByName('Leonardo DiCaprio'),
    ).resolves.toEqual({ id: 'cast-existing' });
    expect(calls.createCastMember).toHaveLength(0);
  });

  it('creates when missing, tolerating a concurrent-insert P2002', async () => {
    // First lookup misses, insert loses the race (P2002), second lookup finds
    // the winner — that IS the member we were asked to find.
    const seq: (Record<string, unknown> | null)[] = [null, memberRow()];
    const repo = {
      getCastMemberByName: jest
        .fn()
        .mockImplementationOnce(() => Promise.resolve(seq[0]))
        .mockImplementationOnce(() => Promise.resolve(seq[1])),
      createCastMember: jest.fn().mockRejectedValue({ code: 'P2002' }),
    };
    const svc = new CastService(
      repo as unknown as CastRepository,
      {
        invalidateNamespaces: () => Promise.resolve(),
      } as unknown as CacheInvalidationService,
    );

    await expect(svc.findOrCreateByName('Raced Actor')).resolves.toEqual({
      id: MEMBER_ID,
    });
    expect(repo.createCastMember).toHaveBeenCalledTimes(1);
  });
});

describe('CastService movie links', () => {
  it('getMovieCast returns parsed items; empty when movie has none', async () => {
    const { service } = harness({});
    await expect(service.getMovieCast(SLUG)).resolves.toEqual({
      movieId: MOVIE_ID,
      items: [
        {
          castId: MEMBER_ID,
          roleName: 'Cobb',
          sortOrder: 0,
          name: 'Leonardo DiCaprio',
          imageUrl: undefined,
        },
      ],
    });

    const empty = harness({ movieBySlug: movieRow({ castMembers: null }) });
    await expect(empty.service.getMovieCast(SLUG)).resolves.toEqual({
      movieId: MOVIE_ID,
      items: [],
    });
  });

  it('getMovieCast 404s on an unknown slug', async () => {
    const { service } = harness({ movieBySlug: null });
    await expect(service.getMovieCast('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('addMovieCast 409s when the member is already linked', async () => {
    const { service, calls } = harness({
      memberByName: memberRow(),
      link: { movieId: MOVIE_ID, castId: MEMBER_ID },
    });

    const error = (await service
      .addMovieCast(SLUG, { name: 'Leonardo DiCaprio' })
      .catch((e: unknown) => e)) as AppException;

    expect(error.code).toBe(ERROR_CODES.CONFLICT);
    expect(error.getStatus()).toBe(409);
    expect(calls.addMovieCastRow).toHaveLength(0);
  });

  it('addMovieCast maps a unique-violation race to 409', async () => {
    const { service } = harness({
      memberByName: memberRow(),
      addError: Object.assign(new Error('duplicate'), { code: 'P2002' }),
    });

    const error = (await service
      .addMovieCast(SLUG, { name: 'Leonardo DiCaprio' })
      .catch((e: unknown) => e)) as AppException;

    expect(error.code).toBe(ERROR_CODES.CONFLICT);
  });

  it('updateMovieCast 404s when the link does not exist', async () => {
    const { service } = harness({ link: null });

    await expect(
      service.updateMovieCast(SLUG, MEMBER_ID, {
        roleName: 'X',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('deleteMovieCast 404s when nothing was deleted', async () => {
    const { service } = harness({ deleteCount: 0 });

    await expect(
      service.deleteMovieCast(SLUG, MEMBER_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('deleteMovieCast removes the link', async () => {
    const { service, calls } = harness({});

    await expect(service.deleteMovieCast(SLUG, MEMBER_ID)).resolves.toEqual({
      castId: MEMBER_ID,
      deleted: true,
    });
    expect(calls.deleteMovieCastRow).toEqual([
      { movieId: MOVIE_ID, castId: MEMBER_ID },
    ]);
  });
});
