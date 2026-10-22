import { SetMetadata } from '@nestjs/common';

export const RAW_RESPONSE_KEY = 'rawResponse';

/**
 * Sends the handler's return value as the whole body. Provider webhooks need
 * their own ack shape (MoMo: empty 204), and `{ data }` would read as a failed
 * ack — so the gateway would keep retrying a payment we already settled.
 */
export const RawResponse = () => SetMetadata(RAW_RESPONSE_KEY, true);
