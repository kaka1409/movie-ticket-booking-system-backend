import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsOptional,
  IsUUID,
} from 'class-validator';

/**
 * Open a transfer. Exactly one of `recipientId` / `recipientEmail` must be
 * given — the service resolves to a User and 422s when nobody matches.
 * (There is no `username` column on User, so email is the lookup key.)
 */
export class CreateTransferDto {
  @IsOptional()
  @IsUUID()
  recipientId?: string;

  @IsOptional()
  @IsEmail()
  recipientEmail?: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  seatIds: string[];

  @IsOptional()
  @IsBoolean()
  transferSnacks?: boolean = false;
}
