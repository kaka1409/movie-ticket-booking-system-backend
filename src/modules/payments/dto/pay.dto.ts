import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty } from 'class-validator';
import { PAYMENT_METHOD_IDS } from 'src/common/constants/payment-methods';

export class PayDto {
  @ApiProperty({ enum: PAYMENT_METHOD_IDS, example: 'vnpay' })
  @IsIn(PAYMENT_METHOD_IDS)
  @IsNotEmpty()
  method: string;
}
