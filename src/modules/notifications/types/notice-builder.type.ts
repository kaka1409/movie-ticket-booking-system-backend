import type { DatabaseClient } from 'src/common/types/database-client.type';
import type { NoticeDraft } from '../interfaces/notice-draft.interface';

/**
 * Builds the draft to deliver. The transaction client is threaded through so
 * every lookup reads the same snapshot as the insert: a ticket minted earlier
 * in the payment transaction must be visible to the notice about it.
 * `undefined` means "no open transaction" (the repository falls back to the
 * request-scoped Prisma client).
 */
export type NoticeBuilder = (
  client?: DatabaseClient,
) => NoticeDraft | Promise<NoticeDraft>;
