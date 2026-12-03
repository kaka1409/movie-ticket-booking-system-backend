import { MovieResearchRepository } from './movie-research.repository';
import type { PrismaService } from 'src/database/prisma/prisma.service';

// The generated Prisma client cannot load under jest — the repository is built
// over an injected fake, so the modules it pulls in are mocked away.
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/generated/prisma/client', () => ({
  Prisma: {},
}));

describe('MovieResearchRepository.upsertCandidate', () => {
  it('writes runId on create but never overwrites it on update', async () => {
    const upsert = jest.fn<
      Promise<{ id: string }>,
      [{ create: Record<string, unknown>; update: Record<string, unknown> }]
    >(() => Promise.resolve({ id: 'cand-1' }));
    const repository = new MovieResearchRepository({
      movieResearchCandidate: { upsert },
    } as unknown as PrismaService);

    await repository.upsertCandidate(42, {
      tmdbId: 42,
      title: 'Some Film',
      sourceUrl: 'https://www.themoviedb.org/movie/42',
      runId: 'run-1',
      status: 'pending',
      importedMovieId: null,
    });

    const args = upsert.mock.calls[0][0];
    // First discovery: the create branch carries the discovering run…
    expect(args.create.runId).toBe('run-1');
    // …while a later run's upsert refreshes everything EXCEPT runId, so the
    // origin run survives re-discovery.
    expect(args.update).not.toHaveProperty('runId');
    expect(args.update).not.toHaveProperty('status');
    expect(args.update).not.toHaveProperty('importedMovieId');
    expect(args.update.title).toBe('Some Film');
  });
});

describe('MovieResearchRepository.failOrphanedRuns', () => {
  it('fails only rows still marked running/paused and stamps finishedAt', async () => {
    const updateMany = jest.fn<
      Promise<{ count: number }>,
      [{ where: unknown; data: Record<string, unknown> }]
    >(() => Promise.resolve({ count: 2 }));
    const repository = new MovieResearchRepository({
      movieResearchRun: { updateMany },
    } as unknown as PrismaService);

    await repository.failOrphanedRuns();

    const args = updateMany.mock.calls[0][0];
    expect(args.where).toEqual({ status: { in: ['running', 'paused'] } });
    expect(args.data.status).toBe('failed');
    expect(args.data.error).toBe('Run interrupted by a server restart');
    expect(args.data.finishedAt).toBeInstanceOf(Date);
  });
});
