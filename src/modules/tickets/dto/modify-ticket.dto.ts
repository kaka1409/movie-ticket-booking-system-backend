import { Type } from 'class-transformer';
import { IsIn, IsOptional, ValidateNested } from 'class-validator';
import { NewSeatsDto } from './new-seats.dto';
import { NewShowtimeDto } from './new-showtime.dto';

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
