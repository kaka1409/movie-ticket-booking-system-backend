export interface AdminSeedSkippedSample {
  date: string;
  roomId: string;
  startTime: string;
  reason: 'exists' | 'conflict' | 'past';
}

export interface AdminSeedShowtimesResult {
  template: string;
  horizonDays: number;
  runDays: number;
  dryRun: boolean;
  /** Candidates that survived every filter (what a real run would insert). */
  planned: number;
  created: number;
  skipped: {
    exists: number;
    conflict: number;
    past: number;
  };
  moviesScheduled: number;
  roomsUsed: number;
  skippedSample: AdminSeedSkippedSample[];
}
