import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GoogleLoginDto {
  @ApiProperty({
    description:
      'Google Identity Services credential — the signed ID token (JWT) returned by the Google button',
    example: 'eyJhbGciOiJSUzI1NiIsImtpZCI6Ii4uLiJ9…',
  })
  @IsString()
  @IsNotEmpty()
  credential: string;
}
