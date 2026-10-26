import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateFoodItemDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  /** Open catalog token (`Notification.type`-style): `popcorn`, `drinks`, … */
  @ApiProperty({ example: 'popcorn' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-z][a-z0-9_-]*$/, {
    message: 'category must be a lowercase token (popcorn, drinks, …)',
  })
  @MaxLength(60)
  category: string;

  @ApiProperty({ example: 45000 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  image?: string;

  @ApiPropertyOptional({ description: 'Vietnamese label' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  nameVi?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean;
}
