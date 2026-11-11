import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole, UserStatus } from 'src/generated/prisma/client';
import {
  ADMIN_USER_SORT_FIELDS,
  type AdminUserSortField,
} from '../types/admin-user-sort.type';
import { SORT_ORDERS, type SortOrder } from 'src/common/types/sort-order.type';

/** Admin user table query — `role` filters; `search` matches email or fullname. */
export class AdminGetUsersDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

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
    description: 'Table column to sort by (default: createdAt desc)',
    enum: ADMIN_USER_SORT_FIELDS,
  })
  @IsOptional()
  @IsIn(ADMIN_USER_SORT_FIELDS)
  sort?: AdminUserSortField;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc' })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  dir?: SortOrder;
}
