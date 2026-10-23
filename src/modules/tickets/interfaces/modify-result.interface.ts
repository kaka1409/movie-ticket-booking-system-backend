export interface ModifyResult {
  ticketId: string;
  showtimeId: string;
  seatIds: string[];
  /** The booking's own money, read before and after; a modify never reprices. */
  oldTotal: number;
  newTotal: number;
  /** Always 0 — the invariant this feature enforces, not a value callers handle. */
  delta: number;
}
