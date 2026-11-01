import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MovieStatus } from 'src/generated/prisma/client';
import { CastMemberInputDto } from './cast-member-input.dto';

export class CreateMovieDto {
  @ApiProperty({ example: 'Dune: Part Three' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  /** Optional: generated from the title when absent. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  synopsis?: string;

  @ApiPropertyOptional({ description: 'Vietnamese synopsis' })
  @IsOptional()
  @IsString()
  synopsisVi?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  director?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  language?: string;

  @ApiPropertyOptional({ example: 166, minimum: 1, maximum: 600 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(600)
  duration?: number;

  @ApiPropertyOptional({ example: '2026-12-18' })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  releaseDate?: string;

  @ApiPropertyOptional({ description: 'AgeRating id' })
  @IsOptional()
  @IsUUID()
  ageRatingId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  posterUrl?: string;

  /**
   * Curated score, 0–10 with one decimal. It is also the initial effective
   * score (`rating`) because a brand-new movie has no reviews yet.
   */
  @ApiPropertyOptional({ example: 8.2, minimum: 0, maximum: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(10)
  editorialRating?: number;

  @ApiPropertyOptional({ enum: MovieStatus })
  @IsOptional()
  @IsEnum(MovieStatus)
  status?: MovieStatus;

  @ApiPropertyOptional({ type: [String], description: 'Genre ids' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  genreIds?: string[];

  @ApiPropertyOptional({ type: [CastMemberInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CastMemberInputDto)
  cast?: CastMemberInputDto[];
}
