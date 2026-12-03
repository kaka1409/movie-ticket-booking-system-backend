import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { Prisma } from 'src/generated/prisma/client';

@Injectable()
export class MovieResearchRepository {
  constructor(private readonly prisma: PrismaService) {}

  createRun(model?: string) {
    return this.prisma.movieResearchRun.create({
      data: { model: model ?? null },
    });
  }

  finishRun(
    id: string,
    data: {
      status: string;
      discovered?: number;
      enriched?: number;
      processed?: number;
      error?: string;
    },
  ) {
    return this.prisma.movieResearchRun.update({
      where: { id },
      data: { ...data, finishedAt: new Date() },
    });
  }

  setRunStatus(id: string, status: string) {
    return this.prisma.movieResearchRun.update({
      where: { id },
      data: { status },
    });
  }

  /** Live counters so polling reads real progress instead of waiting for finishRun. */
  updateRunProgress(
    id: string,
    data: { discovered: number; enriched: number; processed: number },
  ) {
    return this.prisma.movieResearchRun.update({
      where: { id },
      data,
    });
  }

  /** Run control lives in memory, so a process restart orphans rows still
   *  marked running/paused — sweep them at boot or they advertise dead
   *  pause/stop controls forever. */
  failOrphanedRuns() {
    return this.prisma.movieResearchRun.updateMany({
      where: { status: { in: ['running', 'paused'] } },
      data: {
        status: 'failed',
        error: 'Run interrupted by a server restart',
        finishedAt: new Date(),
      },
    });
  }

  recentRuns() {
    return this.prisma.movieResearchRun.findMany({
      orderBy: { startedAt: 'desc' },
      take: 10,
    });
  }

  candidates(status?: string) {
    return this.prisma.movieResearchCandidate.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ releaseDate: 'asc' }, { discoveredAt: 'desc' }],
      take: 100,
    });
  }

  candidate(id: string) {
    return this.prisma.movieResearchCandidate.findUnique({ where: { id } });
  }

  upsertCandidate(
    tmdbId: number,
    data: Prisma.MovieResearchCandidateUncheckedCreateInput,
  ) {
    const refreshable = { ...data };
    delete refreshable.status;
    delete refreshable.importedMovieId;
    // First-discovery wins: `runId` is only written on create — a later run
    // re-surfacing the same tmdbId refreshes the row but keeps the origin run.
    delete refreshable.runId;
    return this.prisma.movieResearchCandidate.upsert({
      where: { tmdbId },
      create: data,
      update: refreshable,
    });
  }

  setStatus(id: string, status: string) {
    return this.prisma.movieResearchCandidate.updateMany({
      where: { id, status: { in: ['pending', 'rejected'] } },
      data: { status },
    });
  }

  setImportedMovie(id: string, movieId: string) {
    return this.prisma.movieResearchCandidate.update({
      where: { id },
      data: { status: 'imported', importedMovieId: movieId },
    });
  }

  claimCandidateImport(id: string) {
    return this.prisma.movieResearchCandidate.updateMany({
      where: { id, status: 'pending', importedMovieId: null },
      data: { status: 'importing' },
    });
  }

  releaseCandidateImport(id: string) {
    return this.prisma.movieResearchCandidate.updateMany({
      where: { id, status: 'importing', importedMovieId: null },
      data: { status: 'pending' },
    });
  }

  deleteCandidate(id: string) {
    return this.prisma.movieResearchCandidate.deleteMany({
      where: {
        id,
        status: { in: ['pending', 'rejected'] },
        importedMovieId: null,
      },
    });
  }

  activeGenres() {
    return this.prisma.genre.findMany({
      where: { isActive: true },
      select: { id: true, name: true, nameVi: true },
    });
  }

  movieTitles() {
    return this.prisma.movie.findMany({ select: { title: true } });
  }
}
