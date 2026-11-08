/** Per-showtime-date ticket check-in counts (`YYYY-MM-DD`). */
export interface CheckinRow {
  day: string;
  total: number;
  used: number;
}
