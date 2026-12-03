import { IsEmail, IsOptional, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * Exactly one of recipientId/recipientEmail (no username col — email is the
 * lookup key); unknown → 422.
 *
 * The whole ticket travels, so there is no seat subset and no snacks toggle:
 * the amount is the booking's total, frozen by the service.
 */
export class CreateTransferDto {
  @IsOptional()
  @IsUUID()
  recipientId?: string;

  @IsOptional()
  // Emails are stored and compared lowercase — `user.email` is a
  // case-sensitive unique column, so mixed-case input would fork accounts.
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsEmail()
  recipientEmail?: string;
}
