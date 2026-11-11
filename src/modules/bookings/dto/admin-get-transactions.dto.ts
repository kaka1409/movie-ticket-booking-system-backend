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
import {
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
} from 'src/generated/prisma/client';
import {
  ADMIN_TRANSACTION_SORT_FIELDS,
  type AdminTransactionSortField,
} from '../types/admin-transaction-sort.type';
import { SORT_ORDERS, type SortOrder } from 'src/common/types/sort-order.type';

/** Admin transaction table query — filters ride on the booking's latest payment. */
export class AdminGetTransactionsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: BookingStatus })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiPropertyOptional({ enum: PaymentStatus })
  @IsOptional()
  @IsEnum(PaymentStatus)
  paymentStatus?: PaymentStatus;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  /** Cinema wall-clock date (`YYYY-MM-DD`) lower bound on the showtime date. */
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
      'Table column to sort by (default: createdAt desc); showtimeDate orders by the showtime wall-clock date/time',
    enum: ADMIN_TRANSACTION_SORT_FIELDS,
  })
  @IsOptional()
  @IsIn(ADMIN_TRANSACTION_SORT_FIELDS)
  sort?: AdminTransactionSortField;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc' })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  dir?: SortOrder;
}
