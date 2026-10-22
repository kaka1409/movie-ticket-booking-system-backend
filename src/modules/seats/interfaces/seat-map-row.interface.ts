import type { SeatMapCell } from './seat-map-cell.interface';

export interface SeatMapRow {
  label: string;
  segments: SeatMapCell[][];
}
