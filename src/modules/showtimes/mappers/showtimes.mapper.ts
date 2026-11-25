import type { SupportedLocale } from 'src/common/utils/locale';
import type { ShowtimeDateOptionView } from '../interfaces/showtime-date-option-view.interface';
import { toDateKey } from 'src/common/utils/date-key.util';

/**
 * Distinct-date record → date-strip option. The weekday token is localized
 * (`en-US` / `vi-VN` short form, uppercased) so both locales render without
 * client-side re-derivation. Pure date math otherwise.
 */
export function toShowtimeDateOption(
  record: {
    date: Date;
  },
  lang: SupportedLocale = 'en',
): ShowtimeDateOptionView {
  const day = new Date(record.date);
  const dateStr = toDateKey(day);
  const weekday = new Intl.DateTimeFormat(lang === 'vn' ? 'vi-VN' : 'en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  })
    .format(day)
    .toUpperCase();
  return {
    date: dateStr,
    dayOfWeek: weekday,
    day: day.getUTCDate(),
    month: day.getUTCMonth() + 1,
    hasShowtimes: true,
  };
}
