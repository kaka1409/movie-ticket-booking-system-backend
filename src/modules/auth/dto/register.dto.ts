import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({
    example: 'Nguyen Van A',
    description: 'Full name of the user',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  fullname: string;

  @ApiProperty({
    example: 'nguyenvana@gmail.com',
    description: 'Account email address',
  })
  @IsString()
  @IsNotEmpty()
  // Emails are stored and compared lowercase — `user.email` is a
  // case-sensitive unique column, so mixed-case input would fork accounts.
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsEmail()
  email: string;

  @ApiProperty({
    example: '0912345678',
    description:
      'Contact phone number (Vietnamese format: 0xxxxxxxxx or +84xxxxxxxxx)',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^(0\d{9}|\+84\d{9})$/, {
    message:
      'Phone must be a valid Vietnamese number (0xxxxxxxxx or +84xxxxxxxxx)',
  })
  phone: string;

  @ApiProperty({
    example: 'Password@123',
    description:
      'Password (min 8 chars, 1 uppercase, 1 number, 1 special character)',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @Matches(/^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])/, {
    message:
      'Password must contain at least one uppercase letter, one number, and one special character',
  })
  password: string;
}
