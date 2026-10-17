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
    example: 5,
    description: 'Rating score from 1 to 5',
    minimum: 1,
    maximum: 5,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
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
