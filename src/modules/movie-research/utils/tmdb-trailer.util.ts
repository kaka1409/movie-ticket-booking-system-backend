/** Subset of a TMDB `videos.results` entry that the backfill cares about. */
export interface TmdbVideo {
  key?: string;
  site?: string;
  type?: string;
  official?: boolean;
  iso_639_1?: string;
}

const YOUTUBE_KEY = /^[A-Za-z0-9_-]{6,32}$/;

/** 0 = most wanted. Official English trailers, then teasers. */
function rank(video: TmdbVideo): number {
  const typeRank = video.type === 'Trailer' ? 0 : 2;
  const officialRank = video.official ? 0 : 1;
  const languageRank = video.iso_639_1 === 'en' ? 0 : 1;
  return typeRank * 4 + officialRank * 2 + languageRank;
}

/**
 * Best playable YouTube trailer from TMDB's `videos` block, as a canonical
 * watch URL (the exact shape the admin DTO accepts). `null` when TMDB lists
 * nothing embeddable — a missing trailer must hide the button, not ship a
 * broken iframe.
 */
export function pickTrailerUrl(
  videos: { results?: TmdbVideo[] } | null | undefined,
): string | null {
  const candidates = (videos?.results ?? []).filter(
    (video): video is TmdbVideo & { key: string } =>
      video.site?.toLowerCase() === 'youtube' &&
      typeof video.key === 'string' &&
      YOUTUBE_KEY.test(video.key) &&
      (video.type === 'Trailer' || video.type === 'Teaser'),
  );
  if (candidates.length === 0) return null;

  const best = candidates.sort((a, b) => rank(a) - rank(b))[0];
  return `https://www.youtube.com/watch?v=${best.key}`;
}
