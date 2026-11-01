import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateReviewDto {
  @ApiProperty({
    example: 'avatar-the-way-of-water',
    description: 'Unique slug identifier of the movie',
  })
  @IsString()
  @IsNotEmpty()
  movieSlug: string;

  @ApiProperty({
    example: 9,
    description: 'Rating score from 1 to 10 (same scale as the movie score)',
    minimum: 1,
    maximum: 10,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  rating: number;

  @ApiProperty({
    example: 'Incredible visual effects and touching storyline!',
    description: 'Review comment / review body',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  comment: string;
}
