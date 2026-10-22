export type SimulatedOutcome = 'success' | 'failure' | 'cancelled';

/** The demo outcomes a client may ask for — one source of truth for the DTO. */
export const SIMULATED_OUTCOMES = [
  'success',
  'failure',
  'cancelled',
] as const satisfies readonly SimulatedOutcome[];
