import { BadRequestException } from '@nestjs/common';
import { MovieResearchService } from './movie-research.service';
import type { MovieResearchRepository } from './movie-research.repository';
import type { MoviesService } from '../movies/movies.service';
import type { RedisLockService } from 'src/integrations/redis/redis-lock.service';

// @nestjs/config, the generated Prisma client and the schedule decorator are
// ESM-only / un-loadable under jest — same mocks as auth.service.spec.ts.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_DAY_AT_2AM: '0 2 * * *' },
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/integrations/redis/redis-lock.service', () => ({
  RedisLockService: class RedisLockService {},
}));
// MoviesService is a heavy dependency the research verbs under test never call.
jest.mock('../movies/movies.service', () => ({
  MoviesService: class MoviesService {},
}));

const RUN_ID = 'run-1';

const realFetch = global.fetch;

beforeEach(() => {
  // No network in unit tests: any provider call fails fast. Tests that need a
  // specific response override this per-case.
  global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
});

afterAll(() => {
  global.fetch = realFetch;
});

interface HarnessOptions {
  config?: Record<string, string | undefined>;
  lockResult?: 'acquired' | 'held';
}

function harness(options: HarnessOptions = {}) {
  const configValues = options.config ?? {};
  const config = {
    get: (key: string) => configValues[key],
  };

  const repoCalls: Record<string, unknown[]> = {
    candidates: [],
    recentRuns: [],
    setRunStatus: [],
    upsertCandidate: [],
    failOrphanedRuns: [],
  };
  const repository = {
    candidates: (status?: string) => {
      repoCalls.candidates.push(status);
      return Promise.resolve([{ id: 'cand-1', status: status ?? null }]);
    },
    recentRuns: () => {
      repoCalls.recentRuns.push(true);
      return Promise.resolve([{ id: RUN_ID }]);
    },
    setRunStatus: (id: string, status: string) => {
      repoCalls.setRunStatus.push({ id, status });
      return Promise.resolve({ id });
    },
    // runResearch internals — shaped so a fully-configured scheduled run can
    // complete against a stubbed fetch (empty upcoming lists).
    createRun: () => Promise.resolve({ id: RUN_ID }),
    movieTitles: () => Promise.resolve([]),
    updateRunProgress: () => Promise.resolve({ id: RUN_ID }),
    upsertCandidate: (tmdbId: number, data: Record<string, unknown>) => {
      repoCalls.upsertCandidate.push({ tmdbId, data });
      return Promise.resolve({ id: 'cand-1' });
    },
    finishRun: () => Promise.resolve({ id: RUN_ID }),
    failOrphanedRuns: () => {
      repoCalls.failOrphanedRuns.push(true);
      return Promise.resolve({ count: 0 });
    },
  };

  const lockCalls: unknown[][] = [];
  const redisLock = {
    withLock: (key: string, ttl: number, fn: () => Promise<unknown>) => {
      lockCalls.push([key, ttl]);
      if (options.lockResult === 'held') return Promise.resolve(null);
      return fn();
    },
  };

  const movies = {
    listMoviesMissingTrailer: () => Promise.resolve([]),
    setMovieTrailer: () => Promise.resolve(false),
  };

  const service = new MovieResearchService(
    repository as unknown as MovieResearchRepository,
    config as never,
    movies as unknown as MoviesService,
    redisLock as unknown as RedisLockService,
  );

  return { service, repoCalls, lockCalls };
}

describe('MovieResearchService.runNow', () => {
  it('400s when provider keys are not configured', () => {
    const { service } = harness({ config: {} });

    expect(() => service.runNow()).toThrow(BadRequestException);
  });

  it('starts a run when keys are configured', () => {
    const { service } = harness({
      config: { TMDB_API_KEY: 'tmdb', OPENROUTER_API_KEY: 'or' },
    });

    // The background run fails fast against the stub repo — that is fine;
    // the contract under test is the accepted request.
    expect(service.runNow()).toEqual({ status: 'started' });
  });
});

describe('MovieResearchService.onApplicationBootstrap', () => {
  it('sweeps orphaned running/paused rows so dead runs lose their controls', async () => {
    const { service, repoCalls } = harness();

    await service.onApplicationBootstrap();

    expect(repoCalls.failOrphanedRuns).toHaveLength(1);
  });
});

describe('MovieResearchService run control', () => {
  it('pause/resume/stop 400 when no run is in flight', async () => {
    const { service } = harness();

    await expect(service.pauseRun(RUN_ID)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.resumeRun(RUN_ID)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(() => service.stopRun(RUN_ID)).toThrow(BadRequestException);
  });

  it('pause/resume flip the flag and persist run status', async () => {
    const { service, repoCalls } = harness();
    // Simulate an in-flight run without booting runResearch's network work.
    (service as unknown as { running: boolean }).running = true;
    (service as unknown as { activeRunId: string }).activeRunId = RUN_ID;

    await expect(service.pauseRun(RUN_ID)).resolves.toEqual({
      status: 'paused',
    });
    await expect(service.resumeRun(RUN_ID)).resolves.toEqual({
      status: 'running',
    });
    expect(repoCalls.setRunStatus).toEqual([
      { id: RUN_ID, status: 'paused' },
      { id: RUN_ID, status: 'running' },
    ]);
  });
});

describe('MovieResearchService.backfillTrailers', () => {
  it('400s without TMDB_API_KEY', () => {
    const { service } = harness({ config: {} });

    expect(() => service.backfillTrailers()).toThrow(BadRequestException);
  });

  it('starts when TMDB_API_KEY is configured', () => {
    const { service } = harness({ config: { TMDB_API_KEY: 'tmdb' } });

    expect(service.backfillTrailers()).toEqual({ status: 'started' });
  });
});

describe('MovieResearchService.scheduledResearch', () => {
  it('does nothing when MOVIE_RESEARCH_ENABLED is not "true"', async () => {
    const { service, repoCalls } = harness({ config: {} });

    await service.scheduledResearch();

    expect(repoCalls.candidates).toHaveLength(0);
  });

  it('warns and skips when enabled but provider keys are missing', async () => {
    const { service, repoCalls } = harness({
      config: { MOVIE_RESEARCH_ENABLED: 'true' },
    });

    await service.scheduledResearch();

    expect(repoCalls.candidates).toHaveLength(0);
  });

  it('runs under the distributed lock when fully configured', async () => {
    // Empty upcoming pages → the run completes without touching the network
    // beyond the two TMDB list calls (stubbed here).
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ results: [] }),
    });

    const { service, lockCalls, repoCalls } = harness({
      config: {
        MOVIE_RESEARCH_ENABLED: 'true',
        TMDB_API_KEY: 'tmdb',
        TMDB_API_BASE_URL: 'https://tmdb.test/3',
        OPENROUTER_API_KEY: 'or',
      },
    });

    await service.scheduledResearch();

    expect(lockCalls[0]?.[0]).toBe('cron:movie-research:scheduled');
    expect(repoCalls.recentRuns).toHaveLength(0);
  });

  it('skips the work entirely when another instance holds the lock', async () => {
    const { service, lockCalls } = harness({
      config: {
        MOVIE_RESEARCH_ENABLED: 'true',
        TMDB_API_KEY: 'tmdb',
        OPENROUTER_API_KEY: 'or',
      },
      lockResult: 'held',
    });

    await service.scheduledResearch();

    // withLock returned null without invoking fn — no run started, and the
    // lock call itself still happened (that's the dedupe mechanism).
    expect(lockCalls).toHaveLength(1);
    expect((service as unknown as { running: boolean }).running).toBe(false);
  });
});

describe('MovieResearchService.listModels', () => {
  const fetchMock = jest.fn<
    Promise<{
      ok: boolean;
      status?: number;
      json?: () => Promise<unknown>;
    }>,
    [string, (RequestInit | undefined)?]
  >();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('fetches OpenRouter models, keeps only free ones, sorts by name', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          data: [
            { id: 'paid/model', name: 'Paid', pricing: { prompt: '0.1' } },
            {
              id: 'free/b',
              name: 'Beta',
              pricing: { prompt: '0', completion: '0' },
            },
            // `:free` suffix is the other free-model signal.
            { id: 'vendor/model:free', name: 'Alpha' },
          ],
        }),
    });

    const { service } = harness();
    const models = await service.listModels();

    expect(models).toEqual([
      { id: 'vendor/model:free', name: 'Alpha' },
      { id: 'free/b', name: 'Beta' },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://openrouter.ai/api/v1/models',
    );
  });

  it('serves the second call from the 10-minute cache', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ data: [] }),
    });

    const { service } = harness();
    await service.listModels();
    await service.listModels();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws when OpenRouter answers non-OK', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503 });

    const { service } = harness();

    await expect(service.listModels()).rejects.toThrow('returned 503');
  });
});

describe('MovieResearchService.runResearch candidate runId', () => {
  const RESEARCH_CONFIG = {
    MOVIE_RESEARCH_ENABLED: 'true',
    TMDB_API_KEY: 'tmdb',
    TMDB_API_BASE_URL: 'https://tmdb.test/3',
    TMDB_IMAGE_BASE_URL: 'https://img.test',
    OPENROUTER_API_KEY: 'or',
    OPENROUTER_MODEL: 'free/model',
  };

  function stubTmdbFetch() {
    global.fetch = jest.fn().mockImplementation((input: unknown) => {
      const url = String(input);
      if (url.includes('/movie/upcoming')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({ results: [{ id: 42, title: 'Upcoming Film' }] }),
        });
      }
      if (url.includes('/movie/42')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              id: 42,
              title: 'Upcoming Film',
              overview: 'A synopsis.',
              release_date: '2026-05-01',
              genres: [],
              credits: { crew: [] },
              release_dates: { results: [] },
              videos: { results: [] },
            }),
        });
      }
      // OpenRouter enrichment fails → the run still upserts with default AI fields.
      return Promise.resolve({ ok: false, status: 500 });
    });
  }

  it('tags a discovered candidate with the discovering run id', async () => {
    stubTmdbFetch();
    const { service, repoCalls } = harness({ config: RESEARCH_CONFIG });

    await service.scheduledResearch();

    expect(repoCalls.upsertCandidate).toHaveLength(1);
    const call = repoCalls.upsertCandidate[0] as {
      tmdbId: number;
      data: Record<string, unknown>;
    };
    expect(call.tmdbId).toBe(42);
    expect(call.data.runId).toBe(RUN_ID);
  });
});

describe('MovieResearchService pass-throughs', () => {
  it('listCandidates/listRuns delegate to the repository', async () => {
    const { service, repoCalls } = harness();

    await service.listCandidates('pending');
    await service.listRuns();

    expect(repoCalls.candidates).toEqual(['pending']);
    expect(repoCalls.recentRuns).toHaveLength(1);
  });
});
