import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * Gate scan input — the raw QR content (`ticketId.qrToken.signature`). The
 * payload is opaque on purpose: the scanner never splits or validates it, the
 * server authenticates the signature.
 */
export class CheckinDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  payload: string;
}
