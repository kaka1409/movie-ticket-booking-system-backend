import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class SeatSegmentInputDto {
  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  start: number;

  @ApiProperty({ example: 10, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  end: number;

  @ApiProperty({ description: 'SeatType id of this segment' })
  @IsUUID()
  seatTypeId: string;
}

class SeatLayoutRowInputDto {
  @ApiProperty({ example: 'A' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4)
  rowLabel: string;

  @ApiProperty({
    type: [SeatSegmentInputDto],
    description: 'Ranges of consecutive seat numbers, in draw order',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SeatSegmentInputDto)
  segments: SeatSegmentInputDto[];
}

/**
 * Whole-room seat layout, the ONLY seat path: replaces every
 * `RoomSeatConfig` segment and re-derives the `Seat` rows from it in ONE
 * transaction. Allowed only for a room with zero showtimes.
 */
export class SetSeatLayoutDto {
  @ApiPropertyOptional({
    type: [SeatLayoutRowInputDto],
    description: 'Omit/empty to wipe',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => SeatLayoutRowInputDto)
  rows?: SeatLayoutRowInputDto[];

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 40,
    description:
      'Editor grid width in seat columns (the aisle gutter is not a column); seat numbers run 1..N across it, so unpainted columns persist as gaps between segments',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(40)
  seatColumnCount?: number;
}
