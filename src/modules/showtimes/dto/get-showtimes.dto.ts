import { IsDateString, IsNotEmpty, IsString, Matches } from 'class-validator';

export class GetShowtimesDto {
  @IsString()
  @IsNotEmpty()
  movieSlug: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;
}
