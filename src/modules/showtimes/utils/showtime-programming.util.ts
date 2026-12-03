/**
 * Auto-programming engine for `POST /admin/showtimes/seed` — the TS twin of
 * `prisma/sql/seed_showtimes_rolling.sql`. Pure functions only: the service
 * loads rows, this file decides which (movie, room, day, slot) cells to fill.
 *
 * Model: every room-day walks its slot ladder chronologically and keeps a
 * slot only when the previously kept showtime ends before it starts (the
 * half-open rule the `showtime_room_no_overlap` EXCLUDE enforces). Movies are
 * drawn from daypart pools — matinee gets all-ages titles, prime gets
 * popular titles, late gets short ones — and a (room, slot) keeps the same
 * movie for `runDays` consecutive days via an absolute-date bucket, so daily
 * re-runs do not reshuffle runs.
 */

export type ProgramSlotBand = 'matinee' | 'all' | 'prime' | 'late';

export interface ProgramSlotDef {
  /** Wall clock `HH:mm` in the cinema zone. */
  startTime: string;
  band: ProgramSlotBand;
}

export interface ProgramSlotTemplate {
  key: string;
  weekday: ProgramSlotDef[];
  weekend: ProgramSlotDef[];
}

/** Slot ladders for the admin seed endpoint; `prisma/sql/seed_showtimes_rolling.sql` keeps its own copy. */
export const PROGRAM_SLOT_TEMPLATES: ProgramSlotTemplate[] = [
  {
    key: 'standard',
    weekday: [
      { startTime: '09:00', band: 'matinee' },
      { startTime: '12:30', band: 'matinee' },
      { startTime: '16:00', band: 'all' },
      { startTime: '19:30', band: 'prime' },
    ],
    weekend: [
      { startTime: '10:00', band: 'matinee' },
      { startTime: '13:30', band: 'matinee' },
      { startTime: '17:00', band: 'all' },
      { startTime: '20:30', band: 'prime' },
    ],
  },
  {
    key: 'full',
    weekday: [
      { startTime: '09:00', band: 'matinee' },
      { startTime: '12:30', band: 'matinee' },
      { startTime: '16:00', band: 'all' },
      { startTime: '19:30', band: 'prime' },
    ],
    weekend: [
      { startTime: '10:00', band: 'matinee' },
      { startTime: '13:30', band: 'matinee' },
      { startTime: '17:00', band: 'all' },
      { startTime: '20:30', band: 'prime' },
      // Only survives the fit-check when the prime movie is short enough.
      { startTime: '22:30', band: 'late' },
    ],
  },
];

export function getSlotTemplate(key: string): ProgramSlotTemplate | undefined {
  return PROGRAM_SLOT_TEMPLATES.find((template) => template.key === key);
}

export interface ProgramMovieInput {
  id: string;
  slug: string;
  /** Minutes; the service filters out null/0 before calling in. */
  duration: number;
  ageRating: string | null;
  rating: number | null;
  isFeatured: boolean;
}

export interface ProgramMovie extends ProgramMovieInput {
  allAges: boolean;
  shortEnough: boolean;
  popular: boolean;
}

/** Daypart membership. `ALL_AGES` ratings mirror the seeded age_rating names. */
export function classifyProgramMovie(movie: ProgramMovieInput): ProgramMovie {
  return {
    ...movie,
    allAges: movie.ageRating === 'P' || movie.ageRating === 'PG-13',
    shortEnough: movie.duration <= 120,
    popular: movie.isFeatured || (movie.rating ?? 0) >= 7.5,
  };
}

export interface ProgramRoomInput {
  id: string;
  /** Resolved by the service from cinema badge + seat rank (2D/IMAX/4DX). */
  formatName: string;
}

export interface ProgramCandidate {
  movieId: string;
  roomId: string;
  formatName: string;
  /** UTC-midnight-encoded cinema date, same encoding as the `date` column. */
  date: Date;
  startTime: string;
  endTime: string;
  band: ProgramSlotBand;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const CLEANING_MINUTES = 15;
/** Late slots must end before this wall-clock minute count + wrap allowance. */
const LATE_MAX_DURATION = 120;

function minutesOf(hhmm: string): number {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
}

function hhmmOf(minutes: number): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  const hours = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mins = String(wrapped % 60).padStart(2, '0');
  return `${hours}:${mins}`;
}

/** FNV-1a — small deterministic hash so seeds are stable across processes. */
function stableHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index++) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function isWeekend(date: Date): boolean {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

function buildPools(
  movies: ProgramMovie[],
): Record<ProgramSlotBand, ProgramMovie[]> {
  const bySlug = [...movies].sort((a, b) => a.slug.localeCompare(b.slug));
  const fallback = (pool: ProgramMovie[]) => (pool.length > 0 ? pool : bySlug);
  return {
    matinee: fallback(bySlug.filter((movie) => movie.allAges)),
    all: bySlug,
    prime: fallback(bySlug.filter((movie) => movie.popular)),
    late: fallback(
      bySlug.filter(
        (movie) => movie.shortEnough && movie.duration <= LATE_MAX_DURATION,
      ),
    ),
  };
}

/**
 * Candidate cells for `days` (UTC-midnight-encoded dates). Slots a long movie
 * would overlap are dropped per room-day, so the emitted set never violates
 * the room overlap rule by construction.
 */
export function buildProgramCandidates(input: {
  movies: ProgramMovie[];
  rooms: ProgramRoomInput[];
  days: Date[];
  templateKey: string;
  runDays: number;
}): ProgramCandidate[] {
  const template = getSlotTemplate(input.templateKey);
  if (!template || input.movies.length === 0 || input.rooms.length === 0) {
    return [];
  }

  const pools = buildPools(input.movies);
  const candidates: ProgramCandidate[] = [];

  for (const day of input.days) {
    const slots = isWeekend(day) ? template.weekend : template.weekday;
    // Absolute bucket: same (room, slot) holds one movie for runDays days and
    // the mapping survives the daily re-run because it never sees dayNo.
    const runBucket = Math.floor(day.getTime() / DAY_MS / input.runDays);

    for (const room of input.rooms) {
      let previousEnd = -1;

      for (const slot of slots) {
        const startMin = minutesOf(slot.startTime);
        if (startMin < previousEnd) continue;

        const pool = pools[slot.band];
        const pick =
          pool[
            stableHash(`${room.id}|${slot.startTime}|${runBucket}`) %
              pool.length
          ];

        const endMin = startMin + pick.duration + CLEANING_MINUTES;
        previousEnd = endMin;

        candidates.push({
          movieId: pick.id,
          roomId: room.id,
          formatName: room.formatName,
          date: new Date(day),
          startTime: slot.startTime,
          endTime: hhmmOf(endMin),
          band: slot.band,
        });
      }
    }
  }

  return candidates;
}
