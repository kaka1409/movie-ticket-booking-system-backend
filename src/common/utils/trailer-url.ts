/** A trailer resolved to the provider that can actually embed it. */
export interface TrailerSource {
  provider: 'youtube' | 'vimeo';
  /** Provider video id (YouTube `v=` value / Vimeo numeric id). */
  videoId: string;
}

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'm.youtube.com',
  'youtube-nocookie.com',
]);
/** YouTube paths whose second segment IS the video id. */
const YOUTUBE_ID_SEGMENTS = new Set(['embed', 'shorts', 'live', 'v']);
const VIMEO_HOSTS = new Set(['vimeo.com', 'player.vimeo.com']);

const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,32}$/;
const VIMEO_ID = /^\d{5,12}$/;

/**
 * Resolve a user-supplied trailer link to a provider + video id, or `null` when
 * it is not a YouTube/Vimeo watch page. Only hosts on the allowlist are
 * accepted: the value ends up in an `<iframe src>`, so an arbitrary URL must be
 * rejected at the boundary instead of being rendered.
 *
 * Unlisted Vimeo links (`vimeo.com/<id>/<hash>`) return `null` — their embed
 * needs the hash, which this shape does not carry.
 */
export function parseTrailerUrl(
  raw: string | null | undefined,
): TrailerSource | null {
  if (typeof raw !== 'string') return null;

  const trimmed = raw.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const segments = url.pathname.split('/').filter(Boolean);
  const first = segments[0] ?? '';

  if (host === 'youtu.be') {
    const videoId = first;
    return YOUTUBE_ID.test(videoId) ? { provider: 'youtube', videoId } : null;
  }

  if (YOUTUBE_HOSTS.has(host)) {
    const videoId =
      first === 'watch'
        ? (url.searchParams.get('v') ?? '')
        : YOUTUBE_ID_SEGMENTS.has(first)
          ? (segments[1] ?? '')
          : '';
    return YOUTUBE_ID.test(videoId) ? { provider: 'youtube', videoId } : null;
  }

  if (VIMEO_HOSTS.has(host)) {
    const isEmbedPath = first === 'video';
    const videoId = isEmbedPath ? (segments[1] ?? '') : first;
    if (!isEmbedPath && segments.length > 1) return null;
    return VIMEO_ID.test(videoId) ? { provider: 'vimeo', videoId } : null;
  }

  return null;
}

/** DTO-level check: `true` when {@link parseTrailerUrl} can embed the value. */
export function isSupportedTrailerUrl(raw: unknown): boolean {
  return typeof raw === 'string' && parseTrailerUrl(raw) !== null;
}
