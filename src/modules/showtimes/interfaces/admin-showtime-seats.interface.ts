export type AdminSeatStatus = 'free' | 'held' | 'booked' | 'checked_in';

export interface AdminSeatCell {
  id: string;
  seatNumber: number;
  label: string;
  kind: string;
  price: number;
  status: AdminSeatStatus;
}

export interface AdminSeatRow {
  label: string;
  seats: AdminSeatCell[];
}

export interface AdminShowtimeSeatsResult {
  showtimeId: string;
  roomName: string;
  roomNameVi: string | null;
  rows: AdminSeatRow[];
}
