export interface ModifyResult {
  ticketId: string;
  showtimeId: string;
  seatIds: string[];
  oldTotal: number;
  newTotal: number;
  delta: number;
  refundStatus: 'none' | 'pending';
}
