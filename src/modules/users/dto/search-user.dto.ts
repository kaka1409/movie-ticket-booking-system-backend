import { IsEmail } from 'class-validator';

/** Exact-email recipient lookup for ticket transfer (`GET /user/search`). */
export class SearchUserDto {
  @IsEmail()
  email: string;
}
