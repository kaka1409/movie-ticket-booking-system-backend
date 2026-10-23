import { ArrayMinSize, IsArray, IsOptional, IsUUID } from 'class-validator';

/**
 * Post-purchase change, limited to swaps that cost nothing: a showtime move
 * (the seats ride along when the room is unchanged) and/or a seat swap between
 * seats of the same type. Send at least one field — the service derives what
 * changed, so there is no `modificationType` to contradict the payload.
 */
export class ModifyTicketDto {
  @IsOptional()
  @IsUUID()
  newShowtimeId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  newSeatIds?: string[];
}
