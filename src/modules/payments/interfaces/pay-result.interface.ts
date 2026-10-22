export interface PayResult {
  status: 'success' | 'failed';
  transactionRef: string | null;
  reason: string | null;
}
