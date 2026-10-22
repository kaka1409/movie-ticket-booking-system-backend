import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty } from 'class-validator';
import {
  SIMULATED_OUTCOMES,
  type SimulatedOutcome,
} from '../types/simulated-outcome.type';

/** Demo-only: which answer the fake provider should give for the live intent. */
export class SimulatePaymentDto {
  @ApiProperty({ enum: [...SIMULATED_OUTCOMES], example: 'success' })
  @IsIn([...SIMULATED_OUTCOMES])
  @IsNotEmpty()
  outcome: SimulatedOutcome;
}
