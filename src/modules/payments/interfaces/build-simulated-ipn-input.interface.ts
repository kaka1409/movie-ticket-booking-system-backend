import type { SimulatedOutcome } from '../types/simulated-outcome.type';

export interface BuildSimulatedIpnInput {
  orderId: string;
  requestId: string;
  amount: number;
  outcome: SimulatedOutcome;
  orderInfo?: string;
  now?: Date;
}
