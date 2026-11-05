import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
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
import { IsSupportedTrailerUrl } from 'src/common/decorators/is-supported-trailer-url';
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

  @ApiPropertyOptional({
    description: 'YouTube/Vimeo watch link the detail page embeds',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @IsSupportedTrailerUrl()
  trailerUrl?: string;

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
