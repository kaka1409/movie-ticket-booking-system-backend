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

/**
 * Modify a ticket. The frontend sends a `showtimeId` (taken from
 * `eligible-showtimes`), never display strings — resolving "7:30 PM / Room 3"
 * back to a row is ambiguous and the wrong layer to guess in.
 *
 * Rules enforced by the service: a showtime change into a different room
 * requires `newSeats` (old seat ids are meaningless there); same-room changes
 * carry the seats over silently.
 */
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
