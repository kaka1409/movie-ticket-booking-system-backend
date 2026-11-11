export interface GroupedShowtimeCinema {
  id: string;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  badge: string;
  showtimes: {
    id: string;
    startTime: string;
    endTime: string;
    format: string;
    roomId: string;
    roomName: string;
    roomNameVi: string | null;
    isAvailable: boolean;
  }[];
}
