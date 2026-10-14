import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class NewShowtimeDto {
  @IsUUID()
  showtimeId: string;
}

export class NewSeatsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  seatIds: string[];
}

/** Frontend sends showtimeId from eligible-showtimes (never display strings — ambiguous). Cross-room requires newSeats; same-room carries over. */
export class ModifyTicketDto {
  @IsIn(['showtime', 'seats', 'both'])
  modificationType: 'showtime' | 'seats' | 'both';

  @IsOptional()
  @ValidateNested()
  @Type(() => NewShowtimeDto)
  newShowtime?: NewShowtimeDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => NewSeatsDto)
  newSeats?: NewSeatsDto;
}
