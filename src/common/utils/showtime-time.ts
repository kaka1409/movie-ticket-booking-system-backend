import { formatTime } from './format-time';
import { wallClockToInstant } from './time-zone';

/**
 * Combine a showtime's date column with its time column into a concrete
 * instant. Both columns are cinema wall clock with no zone: the pg adapter
 * decodes them into UTC-encoded Dates, so the wall clock is read with UTC
 * getters and resolved against the cinema zone (never the host timezone).
 */
export function combineDateAndTime(date: Date, time: Date): Date {
  const [hours, minutes] = formatTime(time).split(':').map(Number);
  return wallClockToInstant({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hours,
    minutes,
  });
}

export function getShowtimeStart(showtime: {
  date: Date;
  startTime: Date;
}): Date {
  return combineDateAndTime(showtime.date, showtime.startTime);
}

/** Minutes after midnight of a wall-clock (`time`) column value. */
function clockMinutes(time: Date): number {
  return time.getUTCHours() * 60 + time.getUTCMinutes();
}

export function getShowtimeEnd(showtime: {
  date: Date;
  startTime: Date;
  endTime: Date;
}): Date {
  const endDate = new Date(showtime.date);

  // Overnight showtimes (end clock time <= start clock time) end the *next*
  // day. Compared on the wall clock, not on instants, and mirrored by the
  // DB-level `showtime_room_no_overlap` EXCLUDE constraint.
  if (clockMinutes(showtime.endTime) <= clockMinutes(showtime.startTime)) {
    endDate.setUTCDate(endDate.getUTCDate() + 1);
  }

  return combineDateAndTime(endDate, showtime.endTime);
}

export function isShowtimeInFuture(
  showtime: { date: Date; startTime: Date },
  now: Date = new Date(),
): boolean {
  return getShowtimeStart(showtime).getTime() > now.getTime();
}
