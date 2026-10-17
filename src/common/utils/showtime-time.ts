import { formatTime } from './format-time';

/**
 * Combine a showtime's date column with its time column into a concrete
 * instant. Time columns are server-local wall-clock (see `formatTime`), so the
 * result uses local `setHours` — no zone conversion.
 */
export function combineDateAndTime(date: Date, time: Date): Date {
  const [hours, minutes] = formatTime(time).split(':').map(Number);
  const at = new Date(date);
  at.setHours(hours, minutes, 0, 0);
  return at;
}

export function getShowtimeStart(showtime: {
  date: Date;
  startTime: Date;
}): Date {
  return combineDateAndTime(showtime.date, showtime.startTime);
}

export function getShowtimeEnd(showtime: {
  date: Date;
  startTime: Date;
  endTime: Date;
}): Date {
  const start = getShowtimeStart(showtime);
  const end = combineDateAndTime(showtime.date, showtime.endTime);

  // Overnight showtimes (end clock time <= start clock time) end the *next*
  // day; mirrors the DB-level `showtime_room_no_overlap` EXCLUDE constraint.
  if (end.getTime() <= start.getTime()) {
    end.setDate(end.getDate() + 1);
  }
  return end;
}

export function isShowtimeInFuture(
  showtime: { date: Date; startTime: Date },
  now: Date = new Date(),
): boolean {
  return getShowtimeStart(showtime).getTime() > now.getTime();
}
