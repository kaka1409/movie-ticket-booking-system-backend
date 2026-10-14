import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsOptional,
  IsUUID,
} from 'class-validator';

/** Exactly one of recipientId/recipientEmail (no username col — email is lookup key); unknown → 422. */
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
