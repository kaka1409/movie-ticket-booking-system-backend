import type { TransferStatus } from 'src/generated/prisma/client';

/**
 * A transfer still owns the ticket's future in these two states: the offer is
 * waiting for the recipient (`pending`), or the recipient accepted and the
 * payment window is open (`awaiting_payment`). While a row is in this set the
 * QR stays revoked and no second offer may open on the same ticket — the
 * partial unique index `ticket_transfer_one_open_per_ticket` enforces it.
 */
export const OPEN_TRANSFER_STATUSES: TransferStatus[] = [
  'pending',
  'awaiting_payment',
];
