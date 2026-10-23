import { SetMetadata } from '@nestjs/common';

export const IDEMPOTENT_ROUTE_KEY = 'idempotent:route';

/**
 * Opts a mutation into `Idempotency-Key` support. The label is the stable
 * scope stored with the key (`bookings.create`), so the same key on another
 * endpoint can never replay the wrong result.
 */
export const Idempotent = (route: string) =>
  SetMetadata(IDEMPOTENT_ROUTE_KEY, route);
