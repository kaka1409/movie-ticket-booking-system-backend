import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ContactMessageStatus } from 'src/generated/prisma/client';

/** Operator triage move: NEW → READ/REPLIED/CLOSED (any target is allowed). */
export class UpdateContactMessageStatusDto {
  @ApiProperty({ enum: ContactMessageStatus })
  @IsEnum(ContactMessageStatus)
  status: ContactMessageStatus;
}
