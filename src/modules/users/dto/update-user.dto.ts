import { IsOptional, IsString, MinLength, IsDateString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateUserDto {
  @ApiPropertyOptional({
    example: 'Nguyen Van B',
    description: 'New full name',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullname?: string;

  @ApiPropertyOptional({
    example: '0987654321',
    description: 'Contact phone number',
  })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    example: '2000-01-01',
    description: 'Date of birth in YYYY-MM-DD format',
  })
  @IsOptional()
  @IsDateString()
  dob?: string;
}
