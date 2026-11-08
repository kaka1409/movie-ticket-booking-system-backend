/**
 * One bucket of paid bookings with their itemized money: seat revenue, F&B
 * revenue, seats sold, booking count and how many carried a combo.
 */
export interface BookingItemBucketRow {
  bucket: string;
  bookings: number;
  ticketRevenue: number;
  fnbRevenue: number;
  seats: number;
  withCombo: number;
}
