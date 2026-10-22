export interface GroupedShowtimeCinema {
  id: string;
  name: string;
  address: string;
  badge: string;
  showtimes: {
    id: string;
    startTime: string;
    endTime: string;
    format: string;
    roomId: string;
    roomName: string;
    isAvailable: boolean;
  }[];
}
