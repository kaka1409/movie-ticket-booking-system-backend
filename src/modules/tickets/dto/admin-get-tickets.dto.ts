import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TicketStatus } from 'src/generated/prisma/client';
import {
  ADMIN_TICKET_SORT_FIELDS,
  type AdminTicketSortField,
} from '../types/admin-ticket-sort.type';
import { SORT_ORDERS, type SortOrder } from 'src/common/types/sort-order.type';

/** Admin ticket table query — `ownerSearch` matches owner or buyer email/name. */
export class AdminGetTicketsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ownerSearch?: string;

  @ApiPropertyOptional({ enum: TicketStatus })
  @IsOptional()
  @IsEnum(TicketStatus)
  status?: TicketStatus;

  /** Cinema wall-clock date (`YYYY-MM-DD`) bounds on the showtime date. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ minimum: 1, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description:
      'Table column to sort by (default: issuedAt desc); showtimeDate orders through booking.showtime',
    enum: ADMIN_TICKET_SORT_FIELDS,
  })
  @IsOptional()
  @IsIn(ADMIN_TICKET_SORT_FIELDS)
  sort?: AdminTicketSortField;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc' })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  dir?: SortOrder;
}
