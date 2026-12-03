import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { MovieStatus } from 'src/generated/prisma/client';
import { MoviesService } from '../movies/movies.service';
import { CreateMovieDto } from '../movies/dto/create-movie.dto';
import { MovieResearchRepository } from './movie-research.repository';
import { pickTrailerUrl, type TmdbVideo } from './utils/tmdb-trailer.util';
import { RedisLockService } from 'src/integrations/redis/redis-lock.service';
import { filter, map, type Observable, Subject } from 'rxjs';
import { toDateKey } from 'src/common/utils/date-key.util';

type ResearchRunEvent = {
  type: 'candidate' | 'progress' | 'done';
  runId: string;
  candidate?: unknown;
  processed?: number;
  discovered?: number;
  enriched?: number;
  status?: string;
};

type TmdbMovie = {
  id: number;
  title: string;
  original_title?: string;
  overview?: string;
  poster_path?: string;
  release_date?: string;
  genre_ids?: number[];
  original_language?: string;
};
type TmdbDetails = TmdbMovie & {
  runtime?: number | null;
  genres?: { id: number; name: string }[];
  credits?: { crew?: { job: string; name: string }[] };
  release_dates?: {
    results?: {
      iso_3166_1: string;
      release_dates: { release_date: string }[];
    }[];
  };
  videos?: { results?: TmdbVideo[] };
};

@Injectable()
export class MovieResearchService implements OnApplicationBootstrap {
  private readonly logger = new Logger(MovieResearchService.name);
  private running = false;
  private backfilling = false;
  private paused = false;
  private stopped = false;
  private activeRunId: string | null = null;
  private runAbort: AbortController | null = null;
  private modelsCache: {
    at: number;
    models: { id: string; name: string }[];
  } | null = null;
  // Hot subject shared by every SSE subscriber; events carry runId so a
  // stream only sees its own run. Never completed — runs are sequential.
  private readonly runEvents = new Subject<ResearchRunEvent>();

  constructor(
    private readonly repo: MovieResearchRepository,
    private readonly config: ConfigService,
    private readonly movies: MoviesService,
    private readonly redisLock: RedisLockService,
  ) {}

  /** Any run still marked running/paused at boot belongs to a dead process —
   *  its in-memory flags and abort handle are gone, so its controls could
   *  never succeed. Fail the rows instead of leaving zombie 'running' runs. */
  async onApplicationBootstrap() {
    try {
      const { count } = await this.repo.failOrphanedRuns();
      if (count > 0)
        this.logger.warn(
          `Marked ${count} interrupted movie research run(s) as failed`,
        );
    } catch (error) {
      this.logger.warn(`Orphaned-run sweep failed: ${String(error)}`);
    }
  }

  @Cron('0 6 * * *', { timeZone: 'Asia/Bangkok' })
  async scheduledResearch() {
    await this.redisLock.withLock(
      'cron:movie-research:scheduled',
      600_000, // 10 minutes TTL
      async () => {
        if (this.config.get('MOVIE_RESEARCH_ENABLED') !== 'true') return;
        if (
          !this.config.get('TMDB_API_KEY') ||
          !this.config.get('OPENROUTER_API_KEY')
        ) {
          this.logger.warn(
            'Scheduled movie research is enabled but provider keys are missing',
          );
          return;
        }
        await this.runResearch();
      },
    );
  }

  /** Free OpenRouter models for the admin picker; cached 10 min — the catalog
   *  changes slowly and the endpoint is public but rate-limited. */
  async listModels() {
    const cached = this.modelsCache;
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.models;
    const response = await fetch('https://openrouter.ai/api/v1/models', {
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok)
      throw new Error(`OpenRouter models returned ${response.status}`);
    const payload = (await response.json()) as {
      data?: {
        id: string;
        name: string;
        pricing?: { prompt?: string; completion?: string };
      }[];
    };
    const models = (payload.data ?? [])
      .filter((model) => {
        const isFreeTag = model.id.endsWith(':free');
        const isZeroPriced =
          Number(model.pricing?.prompt ?? 1) === 0 &&
          Number(model.pricing?.completion ?? 1) === 0;
        return isFreeTag || isZeroPriced;
      })
      .map((model) => ({ id: model.id, name: model.name || model.id }))
      .sort((a, b) => a.name.localeCompare(b.name));
    this.modelsCache = { at: Date.now(), models };
    return models;
  }

  async listCandidates(status?: string) {
    return this.repo.candidates(status);
  }
  async listRuns() {
    return this.repo.recentRuns();
  }

  runNow(model?: string) {
    if (
      !this.config.get('TMDB_API_KEY') ||
      !this.config.get('OPENROUTER_API_KEY')
    ) {
      throw new BadRequestException(
        'Configure TMDB_API_KEY and OPENROUTER_API_KEY before running research',
      );
    }
    if (this.running)
      throw new BadRequestException(
        'A movie research run is already in progress',
      );
    void this.runResearch(model).catch((error) =>
      this.logger.error(`Manual movie research failed: ${String(error)}`),
    );
    return { status: 'started' };
  }

  /** Pause/resume/stop apply to the single in-flight run — the service only
   *  ever runs one at a time (`this.running`), so the id is just a guard. */
  private requireActiveRun(id: string) {
    if (!this.running || this.activeRunId !== id)
      throw new BadRequestException('No matching research run is in progress');
  }

  async pauseRun(id: string) {
    this.requireActiveRun(id);
    if (this.paused) return { status: 'paused' };
    this.paused = true;
    await this.repo.setRunStatus(id, 'paused');
    return { status: 'paused' };
  }

  async resumeRun(id: string) {
    this.requireActiveRun(id);
    if (!this.paused) return { status: 'running' };
    this.paused = false;
    await this.repo.setRunStatus(id, 'running');
    return { status: 'running' };
  }

  stopRun(id: string) {
    this.requireActiveRun(id);
    this.stopped = true;
    this.paused = false;
    // Abort whichever provider call is in flight; the loop breaks at the next
    // iteration boundary and finishes the run row as 'stopped'.
    this.runAbort?.abort();
    return { status: 'stopping' };
  }

  /** SSE feed for one run — candidates/progress/done pushed as they happen. */
  runEventStream(runId: string): Observable<{ data: ResearchRunEvent }> {
    return this.runEvents.pipe(
      filter((event) => event.runId === runId),
      map((event) => ({ data: event })),
    );
  }

  /**
   * Maintenance verb: fills `movie.trailer_url` from TMDB for movies that never
   * got one (the seeded catalog). Async like {@link runNow} — two TMDB calls
   * per movie is far longer than a request should hold — so it answers
   * `started` and logs the summary.
   */
  backfillTrailers() {
    if (!this.config.get('TMDB_API_KEY')) {
      throw new BadRequestException(
        'Configure TMDB_API_KEY before backfilling trailers',
      );
    }
    if (this.backfilling) {
      throw new BadRequestException(
        'A trailer backfill is already in progress',
      );
    }
    void this.runTrailerBackfill().catch((error) =>
      this.logger.error(`Trailer backfill failed: ${String(error)}`),
    );
    return { status: 'started' };
  }

  private async runTrailerBackfill() {
    this.backfilling = true;
    let updated = 0;
    let skipped = 0;
    let failed = 0;
    try {
      const movies = await this.movies.listMoviesMissingTrailer();
      for (const movie of movies) {
        try {
          const trailerUrl = await this.findTrailer(
            movie.title,
            movie.releaseDate,
          );
          if (!trailerUrl) {
            skipped++;
            continue;
          }
          if (await this.movies.setMovieTrailer(movie.id, trailerUrl)) {
            updated++;
          } else {
            // Conditional write matched 0 rows: an admin set it meanwhile.
            skipped++;
          }
        } catch (error) {
          failed++;
          this.logger.warn(
            `Trailer backfill failed for "${movie.title}": ${String(error)}`,
          );
        }
      }
      this.logger.log(
        `trailer backfill done: scanned=${movies.length} updated=${updated} skipped=${skipped} failed=${failed}`,
      );
    } finally {
      this.backfilling = false;
    }
  }

  /** TMDB title search → best match → that movie's trailer URL. */
  private async findTrailer(title: string, releaseDate: Date | null) {
    const search = await this.fetchTmdb<{ results?: { id: number }[] }>(
      '/search/movie',
      {
        language: 'en-US',
        query: title,
        ...(releaseDate
          ? { primary_release_year: releaseDate.toISOString().slice(0, 4) }
          : {}),
      },
    );
    const match = search.results?.[0];
    if (!match) return null;

    const detail = await this.fetchTmdb<TmdbDetails>(`/movie/${match.id}`, {
      language: 'en-US',
      append_to_response: 'videos',
    });
    return pickTrailerUrl(detail.videos);
  }

  /** Blocks the run loop while paused; stop releases it immediately. */
  private async waitIfPaused() {
    while (this.paused && !this.stopped) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  private async runResearch(modelOverride?: string) {
    if (this.running)
      throw new BadRequestException(
        'A movie research run is already in progress',
      );
    this.running = true;
    this.paused = false;
    this.stopped = false;
    this.activeRunId = null;
    this.runAbort = new AbortController();
    const model = modelOverride ?? this.config.get<string>('OPENROUTER_MODEL');
    let run: Awaited<ReturnType<MovieResearchRepository['createRun']>> | null =
      null;
    let discovered = 0;
    let enriched = 0;
    let processed = 0;
    try {
      run = await this.repo.createRun(model ?? undefined);
      this.activeRunId = run.id;
      const source = new Map<number, Set<string>>();
      const normalize = (title: string) =>
        title
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '');
      const existingTitles = new Set(
        (await this.repo.movieTitles()).map((movie) => normalize(movie.title)),
      );
      // Upcoming only: now_playing leaks already-released titles, and TMDB's
      // popularity sort has no date bound — the window keeps "sắp chiếu"
      // honest (today → +90 days).
      const today = toDateKey(new Date());
      const horizon = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      for (const region of ['GLOBAL', 'VN']) {
        const movies = await this.fetchTmdb<{ results: TmdbMovie[] }>(
          '/movie/upcoming',
          {
            language: 'en-US',
            primary_release_date_gte: today,
            primary_release_date_lte: horizon,
            ...(region === 'GLOBAL' ? {} : { region }),
          },
          this.runAbort?.signal,
        );
        for (const item of movies.results ?? []) {
          if (!source.has(item.id)) source.set(item.id, new Set());
          source.get(item.id)!.add(`${region}:upcoming`);
        }
      }

      const seenTitles = new Set(existingTitles);
      for (const [tmdbId, markets] of [...source.entries()].slice(0, 20)) {
        await this.waitIfPaused();
        if (this.stopped) break;
        processed++;
        // `continue` paths below would skip a bottom-of-loop write, so the
        // counters are flushed up front — one iteration of lag at most.
        await this.repo.updateRunProgress(run.id, {
          discovered,
          enriched,
          processed,
        });
        this.runEvents.next({
          type: 'progress',
          runId: run.id,
          processed,
          discovered,
          enriched,
        });
        try {
          const detail = await this.fetchTmdb<TmdbDetails>(
            `/movie/${tmdbId}`,
            {
              language: 'en-US',
              append_to_response: 'credits,release_dates,videos',
            },
            this.runAbort?.signal,
          );
          if (
            seenTitles.has(normalize(detail.title)) ||
            (detail.original_title &&
              seenTitles.has(normalize(detail.original_title)))
          )
            continue;
          const releaseDate = this.getReleaseDate(detail);
          const genres = (detail.genres ?? []).map((genre) => genre.name);
          let ai = {
            synopsisVi: null as string | null,
            reason: 'Chưa tạo được nhận xét AI.',
            confidence: 0,
          };
          try {
            ai = await this.enrich(
              detail,
              genres,
              model,
              this.runAbort?.signal,
            );
            enriched++;
          } catch (error) {
            this.logger.warn(
              `AI enrichment failed for TMDB movie ${tmdbId}: ${String(error)}`,
            );
          }
          const saved = await this.repo.upsertCandidate(tmdbId, {
            tmdbId,
            title: detail.title,
            originalTitle: detail.original_title ?? null,
            synopsis: detail.overview || null,
            synopsisVi: ai.synopsisVi,
            director:
              detail.credits?.crew?.find((person) => person.job === 'Director')
                ?.name ?? null,
            language: detail.original_language ?? null,
            duration: detail.runtime ?? null,
            releaseDate: releaseDate
              ? new Date(`${releaseDate}T00:00:00.000Z`)
              : null,
            posterUrl: detail.poster_path
              ? `${this.config.get('TMDB_IMAGE_BASE_URL')}${detail.poster_path}`
              : null,
            trailerUrl: pickTrailerUrl(detail.videos),
            genres,
            markets: [...markets],
            sourceUrl: `https://www.themoviedb.org/movie/${tmdbId}`,
            aiReason: ai.reason,
            aiConfidence: ai.confidence,
            aiModel: model ?? null,
            status: 'pending',
            importedMovieId: null,
            runId: run.id,
          });
          this.runEvents.next({
            type: 'candidate',
            runId: run.id,
            candidate: saved,
          });
          seenTitles.add(normalize(detail.title));
          if (detail.original_title)
            seenTitles.add(normalize(detail.original_title));
          discovered++;
        } catch (error) {
          this.logger.warn(
            `Could not enrich TMDB movie ${tmdbId}: ${String(error)}`,
          );
        }
      }
      const finalStatus = this.stopped ? 'stopped' : 'completed';
      await this.repo.finishRun(run.id, {
        status: finalStatus,
        discovered,
        enriched,
        processed,
      });
      this.runEvents.next({ type: 'done', runId: run.id, status: finalStatus });
      return { id: run.id, status: finalStatus, discovered, enriched };
    } catch (error) {
      if (run) {
        await this.repo.finishRun(run.id, {
          status: 'failed',
          discovered,
          enriched,
          processed,
          error: String(error).slice(0, 2000),
        });
        this.runEvents.next({
          type: 'done',
          runId: run.id,
          status: 'failed',
        });
      }
      throw error;
    } finally {
      this.running = false;
      this.paused = false;
      this.stopped = false;
      this.activeRunId = null;
      this.runAbort = null;
    }
  }

  private async fetchTmdb<T>(
    path: string,
    params: Record<string, string>,
    signal?: AbortSignal,
  ): Promise<T> {
    const url = new URL(`${this.config.get('TMDB_API_BASE_URL')}${path}`);
    url.searchParams.set('api_key', this.config.get('TMDB_API_KEY')!);
    for (const [key, value] of Object.entries(params))
      url.searchParams.set(key, value);
    const response = await fetch(url, {
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
        : AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`TMDB returned ${response.status}`);
    return response.json() as Promise<T>;
  }

  private getReleaseDate(detail: TmdbDetails) {
    const vn = detail.release_dates?.results?.find(
      (entry) => entry.iso_3166_1 === 'VN',
    )?.release_dates?.[0]?.release_date;
    const us = detail.release_dates?.results?.find(
      (entry) => entry.iso_3166_1 === 'US',
    )?.release_dates?.[0]?.release_date;
    return (
      vn?.slice(0, 10) ||
      us?.slice(0, 10) ||
      detail.release_date?.slice(0, 10) ||
      null
    );
  }

  private async enrich(
    movie: TmdbDetails,
    genres: string[],
    model: string | undefined,
    signal?: AbortSignal,
  ): Promise<{
    synopsisVi: string | null;
    reason: string;
    confidence: number;
  }> {
    const response = await fetch(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.get('OPENROUTER_API_KEY')}`,
          'Content-Type': 'application/json',
          'HTTP-Referer':
            this.config.get<string>('FE_BASE_URL') ?? 'http://localhost:3000',
          'X-Title': 'PrimeSeat Movie Research',
        },
        body: JSON.stringify({
          model: model ?? this.config.get<string>('OPENROUTER_MODEL'),
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Return JSON only with synopsisVi (Vietnamese translation of the supplied synopsis; null if empty), reason (brief Vietnamese explanation based only on supplied facts), confidence (integer 0-100). Never invent release dates, ratings, popularity, or box-office facts.',
            },
            {
              role: 'user',
              content: JSON.stringify({
                title: movie.title,
                overview: movie.overview,
                releaseDate: movie.release_date,
                genres,
              }),
            },
          ],
        }),
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(30_000)])
          : AbortSignal.timeout(30_000),
      },
    );
    if (!response.ok) throw new Error(`OpenRouter returned ${response.status}`);
    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error('OpenRouter returned an empty response');
    const parsed = JSON.parse(content) as {
      synopsisVi?: unknown;
      reason?: unknown;
      confidence?: unknown;
    };
    return {
      synopsisVi:
        typeof parsed.synopsisVi === 'string'
          ? parsed.synopsisVi.slice(0, 5000)
          : null,
      reason:
        typeof parsed.reason === 'string'
          ? parsed.reason.slice(0, 2000)
          : 'Phim được tìm thấy từ dữ liệu TMDB.',
      confidence: Math.max(0, Math.min(100, Number(parsed.confidence) || 0)),
    };
  }

  async reviewCandidate(id: string, status: 'pending' | 'rejected') {
    const candidate = await this.repo.candidate(id);
    if (!candidate) throw new NotFoundException('Movie suggestion not found');
    if (candidate.status === 'imported' || candidate.status === 'importing')
      throw new BadRequestException('This suggestion can no longer be changed');
    const updated = await this.repo.setStatus(id, status);
    if (!updated.count)
      throw new BadRequestException(
        'Suggestion is already being imported or has been imported',
      );
    return { id, status };
  }

  async importCandidate(id: string) {
    const candidate = await this.repo.candidate(id);
    if (!candidate) throw new NotFoundException('Movie suggestion not found');
    if (candidate.status !== 'pending' || candidate.importedMovieId)
      throw new BadRequestException('Only pending suggestions can be imported');
    const claimed = await this.repo.claimCandidateImport(id);
    if (claimed.count !== 1)
      throw new BadRequestException(
        'Suggestion is already being reviewed or imported',
      );
    let movieCreated = false;
    try {
      const genres = await this.repo.activeGenres();
      const genreNames = Array.isArray(candidate.genres)
        ? candidate.genres.filter(
            (value): value is string => typeof value === 'string',
          )
        : [];
      const genreIds = genres
        .filter((genre) =>
          genreNames.some(
            (name) => name.toLowerCase() === genre.name.toLowerCase(),
          ),
        )
        .map((genre) => genre.id);
      const dto: CreateMovieDto = {
        title: candidate.title,
        synopsis: candidate.synopsis ?? undefined,
        synopsisVi: candidate.synopsisVi ?? undefined,
        director: candidate.director ?? undefined,
        language: candidate.language ?? undefined,
        releaseDate: candidate.releaseDate
          ? toDateKey(candidate.releaseDate)
          : undefined,
        duration: candidate.duration ?? undefined,
        posterUrl: candidate.posterUrl ?? undefined,
        trailerUrl: candidate.trailerUrl ?? undefined,
        genreIds,
        status:
          candidate.releaseDate && candidate.releaseDate > new Date()
            ? MovieStatus.coming_soon
            : MovieStatus.now_showing,
      };
      const movie = await this.movies.createMovie(dto);
      movieCreated = true;
      await this.repo.setImportedMovie(id, movie.id);
      return movie;
    } catch (error) {
      // The movie row and the candidate link live in different services, so
      // they cannot share a transaction. If the link write failed after the
      // movie was created, releasing the claim lets an admin retry — the
      // orphaned movie row is the accepted cost (a duplicate on retry is
      // cheaper than a candidate stuck in 'importing' forever, which no code
      // path can recover).
      if (movieCreated) {
        try {
          await this.repo.releaseCandidateImport(id);
        } catch (releaseError) {
          this.logger.error(
            `candidate ${id} stuck 'importing' after a failed import link: ${releaseError instanceof Error ? releaseError.message : 'unknown'}`,
          );
        }
      } else {
        await this.repo.releaseCandidateImport(id);
      }
      throw error;
    }
  }

  async deleteCandidate(id: string) {
    const candidate = await this.repo.candidate(id);
    if (!candidate) throw new NotFoundException('Movie suggestion not found');
    if (candidate.status === 'imported' || candidate.status === 'importing')
      throw new BadRequestException('Cannot delete an imported suggestion');
    if (candidate.importedMovieId)
      throw new BadRequestException(
        'Cannot delete a suggestion that has been imported as a movie',
      );
    const deleted = await this.repo.deleteCandidate(id);
    if (!deleted.count)
      throw new BadRequestException('Suggestion cannot be deleted');
    return { id };
  }
}
