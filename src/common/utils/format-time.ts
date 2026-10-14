/** "HH:mm" for showtime/booking reads. Date = server-local wall-clock (time column — no zone convert); string assumed HH:mm[:ss], truncated. */
export function formatTime(value: Date | string): string {
  if (typeof value === 'string') return value.slice(0, 5);

  const hours = String(value.getHours()).padStart(2, '0');
  const minutes = String(value.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}
