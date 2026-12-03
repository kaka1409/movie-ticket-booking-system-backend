import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyEmailDto {
  @ApiProperty({
    example: '9f1c2ab4...',
    description: 'Raw verification token from the verify-email link',
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}
