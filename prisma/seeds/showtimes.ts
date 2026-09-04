import { PrismaClient } from '@prisma/client';
import { CinemaRoomRecord } from './cinemas';

interface ShowtimeSeed {
  movieSlug: string;
  cinemaIndex: number;
  roomIndex: number;
  daysFromNow: number;
  startTime: string;
  endTime: string;
  format: string;
}

function buildShowtimes() {
  const showtimes: ShowtimeSeed[] = [];

  const movies = [
    { slug: 'interstellar', cinemaIndex: 0, roomIndex: 0, start: '11:30', end: '14:19' },
    { slug: 'interstellar', cinemaIndex: 0, roomIndex: 2, start: '18:15', end: '21:04' },
    { slug: 'interstellar', cinemaIndex: 2, roomIndex: 0, start: '10:45', end: '13:34' },
    { slug: 'interstellar', cinemaIndex: 2, roomIndex: 4, start: '22:00', end: '00:49' },

    { slug: 'avengers', cinemaIndex: 0, roomIndex: 4, start: '21:30', end: '23:53' },
    { slug: 'avengers', cinemaIndex: 1, roomIndex: 1, start: '12:15', end: '14:38' },
    { slug: 'avengers', cinemaIndex: 3, roomIndex: 1, start: '11:00', end: '13:23' },
    { slug: 'avengers', cinemaIndex: 3, roomIndex: 5, start: '21:00', end: '23:23' },

    { slug: 'joker', cinemaIndex: 1, roomIndex: 3, start: '15:30', end: '17:32' },
    { slug: 'joker', cinemaIndex: 1, roomIndex: 3, start: '22:15', end: '00:17' },
    { slug: 'joker', cinemaIndex: 4, roomIndex: 0, start: '12:00', end: '14:02' },

    { slug: 'divided', cinemaIndex: 3, roomIndex: 3, start: '14:00', end: '15:48' },
    { slug: 'divided', cinemaIndex: 3, roomIndex: 1, start: '17:30', end: '19:18' },
    { slug: 'divided', cinemaIndex: 5, roomIndex: 0, start: '10:30', end: '12:18' },

    { slug: 'inception', cinemaIndex: 1, roomIndex: 0, start: '15:30', end: '18:18' },
    { slug: 'inception', cinemaIndex: 2, roomIndex: 2, start: '16:00', end: '18:48' },
    { slug: 'inception', cinemaIndex: 4, roomIndex: 2, start: '15:15', end: '18:03' },
    { slug: 'inception', cinemaIndex: 4, roomIndex: 2, start: '21:45', end: '00:33' },

    { slug: 'the-dark-knight', cinemaIndex: 0, roomIndex: 0, start: '18:15', end: '21:07' },
    { slug: 'the-dark-knight', cinemaIndex: 2, roomIndex: 0, start: '19:30', end: '22:22' },
    { slug: 'the-dark-knight', cinemaIndex: 5, roomIndex: 2, start: '16:30', end: '19:22' },

    { slug: 'oppenheimer', cinemaIndex: 2, roomIndex: 3, start: '13:15', end: '16:15' },
    { slug: 'oppenheimer', cinemaIndex: 4, roomIndex: 3, start: '18:45', end: '21:45' },
    { slug: 'oppenheimer', cinemaIndex: 5, roomIndex: 1, start: '13:45', end: '16:45' },
    { slug: 'oppenheimer', cinemaIndex: 5, roomIndex: 3, start: '22:30', end: '01:30' },
  ];

  return movies.map((m) => ({
    movieSlug: m.slug,
    cinemaIndex: m.cinemaIndex,
    roomIndex: m.roomIndex,
    daysFromNow: 0,
    startTime: m.start,
    endTime: m.end,
    format: m.slug === 'the-dark-knight' ? 'IMAX' : '2D',
  }));
}

export async function seedShowtimes(
  prisma: PrismaClient,
  movieMap: Record<string, string>,
  rooms: CinemaRoomRecord[],
) {
  console.log('  Seeding showtimes...');
  const showtimeSeeds = buildShowtimes();
  let count = 0;

  const cinemaBuckets = new Map<string, CinemaRoomRecord[]>();
  for (const room of rooms) {
    const existing = cinemaBuckets.get(room.cinemaId) || [];
    existing.push(room);
    cinemaBuckets.set(room.cinemaId, existing);
  }

  const cinemaIds = [...cinemaBuckets.keys()];

  for (const st of showtimeSeeds) {
    const movieId = movieMap[st.movieSlug];
    if (!movieId) continue;

    const cinemaId = cinemaIds[st.cinemaIndex];
    if (!cinemaId) continue;

    const cinemaRooms = cinemaBuckets.get(cinemaId) || [];
    const room = cinemaRooms[st.roomIndex];
    if (!room) continue;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const showDate = new Date(today);
    showDate.setDate(showDate.getDate() + st.daysFromNow);

    const existing = await prisma.showtime.findFirst({
      where: {
        movieId,
        roomId: room.roomId,
        date: showDate,
        startTime: new Date(`1970-01-01T${st.startTime}:00`),
      },
    });

    if (!existing) {
      await prisma.showtime.create({
        data: {
          movieId,
          roomId: room.roomId,
          date: showDate,
          startTime: new Date(`1970-01-01T${st.startTime}:00`),
          endTime: new Date(`1970-01-01T${st.endTime}:00`),
          format: st.format,
        },
      });
    }
    count++;
  }

  console.log(`  ✓ ${count} showtimes seeded`);
}
