import { PrismaClient } from '@prisma/client';

const CINEMAS = [
  { name: 'PrimeSeat Cinema Thu Duc', address: '216 Vo Van Ngan, TP. Thu Duc, TP.HCM', badge: 'IMAX' },
  { name: 'PrimeSeat Cinema Go Vap', address: '19 Quang Trung, Q. Go Vap, TP.HCM', badge: 'STANDARD' },
  { name: 'PrimeSeat Cinema Quan 1', address: '135 Nguyen Hue, Q.1, TP.HCM', badge: 'IMAX' },
  { name: 'PrimeSeat Cinema Tan Binh', address: '11 Cuu Long, Q. Tan Binh, TP.HCM', badge: 'DOLBY ATMOS' },
  { name: 'PrimeSeat Cinema Binh Tan', address: '158 Bui Tu Toan, Q. Binh Tan, TP.HCM', badge: 'STANDARD' },
  { name: 'PrimeSeat Cinema Ha Noi', address: '282 Dao Tan, Q. Ba Dinh, Ha Noi', badge: 'PREMIUM' },
];

const ROOMS_PER_CINEMA: Record<string, string[]> = {
  'PrimeSeat Cinema Thu Duc': ['Screen 1', 'Screen 2', 'Screen 3', 'Screen 4', 'Screen 5'],
  'PrimeSeat Cinema Go Vap': ['Screen 1', 'Screen 2', 'Screen 3', 'Screen 4'],
  'PrimeSeat Cinema Quan 1': ['Screen 1', 'Screen 2', 'Screen 3', 'Screen 4', 'Screen 5'],
  'PrimeSeat Cinema Tan Binh': ['Screen 1', 'Screen 2', 'Screen 3', 'Screen 4', 'Screen 5', 'Screen 6'],
  'PrimeSeat Cinema Binh Tan': ['Screen 1', 'Screen 2', 'Screen 3', 'Screen 4', 'Screen 5'],
  'PrimeSeat Cinema Ha Noi': ['Screen 1', 'Screen 2', 'Screen 3', 'Screen 4', 'Screen 5'],
};

export interface CinemaRoomRecord {
  cinemaId: string;
  cinemaName: string;
  roomId: string;
  roomName: string;
}

export async function seedCinemas(prisma: PrismaClient) {
  console.log('  Seeding cinemas & rooms...');
  const rooms: CinemaRoomRecord[] = [];

  for (const cinema of CINEMAS) {
    const existing = await prisma.cinema.findFirst({ where: { name: cinema.name } });
    const cinemaRecord = existing
      ? await prisma.cinema.update({ where: { id: existing.id }, data: { address: cinema.address, badge: cinema.badge } })
      : await prisma.cinema.create({ data: cinema });

    const roomNames = ROOMS_PER_CINEMA[cinema.name] || ['Screen 1'];
    for (const roomName of roomNames) {
      const existingRoom = await prisma.room.findFirst({
        where: { cinemaId: cinemaRecord.id, name: roomName },
      });
      const roomRecord = existingRoom
        ? existingRoom
        : await prisma.room.create({
            data: { cinemaId: cinemaRecord.id, name: roomName },
          });

      rooms.push({
        cinemaId: cinemaRecord.id,
        cinemaName: cinema.name,
        roomId: roomRecord.id,
        roomName,
      });
    }
  }

  console.log(`  ✓ ${CINEMAS.length} cinemas, ${rooms.length} rooms seeded`);
  return rooms;
}
