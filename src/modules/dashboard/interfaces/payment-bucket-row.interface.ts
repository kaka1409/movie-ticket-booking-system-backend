/** One bucket of successful booking-kind payments (`$queryRaw` row). */
export interface PaymentBucketRow {
  bucket: string;
  revenue: number;
  payments: number;
}
