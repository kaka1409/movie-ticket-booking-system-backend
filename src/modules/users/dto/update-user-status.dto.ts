import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserStatus } from 'src/generated/prisma/client';

/**
 * Ban / unban switch. `banned`: active refresh tokens are revoked server-side
 * and login/refresh reject with ACCOUNT_BANNED; the row (and its history)
 * stay.
 */
export class UpdateUserStatusDto {
  @ApiProperty({ enum: UserStatus })
  @IsEnum(UserStatus)
  status: UserStatus;
}
