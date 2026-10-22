export interface CancelResult {
  success: boolean;
  refundStatus: 'processing' | 'none';
  refundAmount: number;
}
