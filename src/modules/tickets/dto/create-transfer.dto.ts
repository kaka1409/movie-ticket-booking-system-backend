import { IsEmail, IsOptional, IsUUID } from 'class-validator';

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
  @IsEmail()
  recipientEmail?: string;
}
