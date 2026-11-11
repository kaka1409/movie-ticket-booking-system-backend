/** One showtime inside the admin day-schedule hierarchy. */
export interface AdminScheduleSlot {
  id: string;
  startTime: string;
  endTime: string;
  format: string;
  movie: {
    id: string;
    title: string;
    slug: string;
    posterUrl: string | null;
    duration: number | null;
    ageRating: string | null;
  };
  bookedSeats: number;
  heldSeats: number;
  totalSeats: number;
  isPast: boolean;
}

export interface AdminScheduleRoom {
  id: string;
  name: string;
  nameVi: string | null;
  totalSeats: number;
  showtimes: AdminScheduleSlot[];
}

export interface AdminScheduleCinema {
  id: string;
  name: string;
  address: string;
  badge: string | null;
  rooms: AdminScheduleRoom[];
}

export interface AdminScheduleResult {
  date: string;
  cinemas: AdminScheduleCinema[];
}

export interface AdminScheduleDayCount {
  date: string;
  count: number;
}
