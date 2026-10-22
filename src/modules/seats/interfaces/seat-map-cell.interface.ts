import type { SeatMapCellKind } from '../types/seat-map-cell-kind.type';
import type { SeatMapCellStatus } from '../types/seat-map-cell-status.type';

export interface SeatMapCell {
  id: string;
  seatIds: string[];
  label: string;
  col: number;
  kind: SeatMapCellKind;
  status: SeatMapCellStatus;
  price: number;
  pairId?: string;
}
