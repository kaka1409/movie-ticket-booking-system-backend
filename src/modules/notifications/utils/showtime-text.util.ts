import { CINEMA_TIME_ZONE } from 'src/common/utils/time-zone';
import type { SupportedLocale } from 'src/common/utils/locale';

/**
 * Showtime instant → the bit of text a notice shows. Locale-dependent on
 * purpose: the notice stores the instant, so one row reads correctly in either
 * language. The zone is the cinema's, never the host's (production runs UTC).
 */
export function formatShowtimeNotice(
  isoInstant: string,
  lang: SupportedLocale,
): string {
  return new Intl.DateTimeFormat(lang === 'vn' ? 'vi-VN' : 'en-GB', {
    timeZone: CINEMA_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(isoInstant));
}
