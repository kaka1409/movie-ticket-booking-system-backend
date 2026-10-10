import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsNotEmpty,
  IsUUID,
} from 'class-validator';
import { MAX_SEATS_PER_BOOKING } from '../../../common/constants/booking';

export class UpsertSeatHoldsDto {
  @ApiProperty({ format: 'uuid', description: 'Showtime id' })
  @IsUUID()
  @IsNotEmpty()
  showtimeId: string;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: `Seat ids to hold (max ${MAX_SEATS_PER_BOOKING} individual seats; sweetbox pairs send both ids)`,
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('all', { each: true })
  @ArrayMaxSize(MAX_SEATS_PER_BOOKING)
  seatIds: string[];
}

export class GetSeatHoldDto {
  @ApiProperty({ format: 'uuid', description: 'Showtime id' })
  @IsUUID()
  @IsNotEmpty()
  showtimeId: string;
}
