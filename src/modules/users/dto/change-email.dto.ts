import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class ChangeEmailDto {
  @ApiProperty({
    example: 'newaddress@gmail.com',
    description: 'The new email address to verify and switch to',
  })
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsEmail()
  newEmail: string;

  @ApiProperty({
    example: 'Password@123',
    description: 'Current account password (proves it is really you)',
  })
  @IsString()
  @IsNotEmpty()
  password: string;
}
