import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class ShowtimesRepository {
  constructor(private readonly prisma: PrismaService) {}

  getMovieDetailBySlug(slug: string) {
    return this.prisma.movie.findUnique({
      where: { slug },
      select: {
        id: true,
        title: true,
        slug: true,
        posterUrl: true,
        duration: true,
        ageRating: { select: { name: true } },
      },
    });
  }

  getShowtimesByMovieAndDate(movieId: string, date: string, cinemaId?: string) {
    return this.prisma.showtime.findMany({
      where: {
        movieId,
        date: new Date(`${date}T00:00:00.000Z`),
        ...(cinemaId ? { room: { cinemaId } } : {}),
      },
      orderBy: [{ startTime: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        format: { select: { name: true } },
        room: {
          select: {
            id: true,
            name: true,
            nameVi: true,
            cinema: {
              select: {
                id: true,
                name: true,
                address: true,
                latitude: true,
                longitude: true,
                badge: true,
              },
            },
          },
        },
      },
    });
  }

  getShowtimeDatesByMovie(movieId: string, fromDate?: Date) {
    return this.prisma.showtime.findMany({
      where: {
        movieId,
        ...(fromDate ? { date: { gte: fromDate } } : {}),
      },
      select: {
        date: true,
      },
      distinct: ['date'],
      orderBy: {
        date: 'asc',
      },
    });
  }

  getShowtimeById(id: string) {
    return this.prisma.showtime.findUnique({
      where: { id },
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        format: { select: { name: true } },
        movie: {
          select: {
            id: true,
            title: true,
            slug: true,
            posterUrl: true,
            duration: true,
            ageRating: { select: { name: true } },
          },
        },
        room: {
          select: {
            id: true,
            name: true,
            nameVi: true,
            cinema: {
              select: {
                id: true,
                name: true,
                address: true,
                latitude: true,
                longitude: true,
                badge: true,
              },
            },
          },
        },
      },
    });
  }

  // ─── Admin write paths ────────────────────────────────────────

  getRoomById(roomId: string) {
    return this.prisma.room.findUnique({ where: { id: roomId } });
  }

  getFormatById(formatId: string) {
    return this.prisma.format.findUnique({ where: { id: formatId } });
  }

  /**
   * Showtimes of one room on the given wall-clock days. Overlap in TS
   * (`getShowtimeStart`/`getShowtimeEnd` on these rows) mirrors the DB
   * `tsrange` EXCLUDE — callers pass `[day − 1, day, day + 1]` so overnight
   * neighbours are seen.
   */
  getRoomShowtimesOnDates(roomId: string, dates: Date[]) {
    return this.prisma.showtime.findMany({
      where: {
        roomId,
        date: { in: dates },
      },
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
      },
    });
  }

  createShowtime(data: Prisma.ShowtimeCreateInput) {
    return this.prisma.showtime.create({
      data,
      include: {
        movie: {
          select: { id: true, slug: true, title: true, duration: true },
        },
        room: {
          select: {
            id: true,
            name: true,
            nameVi: true,
            cinema: { select: { id: true, name: true } },
          },
        },
        format: { select: { id: true, name: true } },
      },
    });
  }

  getShowtimeRowById(id: string) {
    return this.prisma.showtime.findUnique({
      where: { id },
      include: {
        movie: {
          select: { id: true, slug: true, title: true, duration: true },
        },
        room: {
          select: {
            id: true,
            name: true,
            nameVi: true,
            cinema: { select: { id: true, name: true } },
          },
        },
        format: { select: { id: true, name: true } },
      },
    });
  }

  countEditedBookingsByShowtime(showtimeId: string) {
    return this.prisma.booking.count({
      where: {
        showtimeId,
        status: { in: ['pending', 'paid'] },
      },
    });
  }

  countAllBookingsByShowtime(showtimeId: string) {
    return this.prisma.booking.count({ where: { showtimeId } });
  }

  updateShowtimeById(id: string, data: Prisma.ShowtimeUpdateInput) {
    return this.prisma.showtime.update({
      where: { id },
      data,
      include: {
        movie: {
          select: { id: true, slug: true, title: true, duration: true },
        },
        room: {
          select: {
            id: true,
            name: true,
            nameVi: true,
            cinema: { select: { id: true, name: true } },
          },
        },
        format: { select: { id: true, name: true } },
      },
    });
  }

  deleteShowtimeById(id: string) {
    return this.prisma.showtime.delete({ where: { id } });
  }

  // ─── Admin schedule board / seed reads ──────────────────────

  /** All showtimes of one wall-clock date with movie/room/cinema/format. */
  getScheduleShowtimes(date: Date) {
    return this.prisma.showtime.findMany({
      where: { date },
      orderBy: [{ roomId: 'asc' }, { startTime: 'asc' }],
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        format: { select: { name: true } },
        movie: {
          select: {
            id: true,
            title: true,
            slug: true,
            posterUrl: true,
            duration: true,
            ageRating: { select: { name: true } },
          },
        },
        room: {
          select: {
            id: true,
            name: true,
            nameVi: true,
            cinema: {
              select: { id: true, name: true, address: true, badge: true },
            },
            _count: { select: { seats: true } },
          },
        },
      },
    });
  }

  /** Per-showtime seat occupancy for live bookings (pending = held, paid = booked). */
  async getShowtimeSeatCounts(showtimeIds: string[]) {
    if (showtimeIds.length === 0) return [];
    return this.prisma.$queryRaw<
      { showtimeId: string; booked: number; held: number }[]
    >`
      SELECT b.showtime_id AS "showtimeId",
             COUNT(*) FILTER (WHERE b.status = 'paid')::int AS booked,
             COUNT(*) FILTER (WHERE b.status = 'pending')::int AS held
      FROM booking_seat bs
      JOIN booking b ON b.id = bs.booking_id
      WHERE b.showtime_id IN (${Prisma.join(showtimeIds)})
        AND b.status IN ('pending', 'paid')
      GROUP BY b.showtime_id
    `;
  }

  /** Showtimes per wall-clock date inside [from, to] — date-strip badges. */
  getShowtimeCountsByDate(from: Date, to: Date) {
    return this.prisma.showtime.groupBy({
      by: ['date'],
      where: { date: { gte: from, lte: to } },
      _count: { _all: true },
    });
  }

  /** `now_showing` movies with everything the programming pools need. */
  getSchedulableMovies() {
    return this.prisma.movie.findMany({
      where: { status: 'now_showing', duration: { gt: 0 } },
      select: {
        id: true,
        slug: true,
        duration: true,
        rating: true,
        isFeatured: true,
        ageRating: { select: { name: true } },
      },
      orderBy: { slug: 'asc' },
    });
  }

  /** Rooms with cinema badge and seat count — the format rule needs both. */
  getRoomsForProgramming() {
    return this.prisma.room.findMany({
      // A room without seats cannot sell a single ticket — skip it entirely.
      where: { seats: { some: {} } },
      select: {
        id: true,
        name: true,
        cinema: { select: { id: true, name: true, badge: true } },
        _count: { select: { seats: true } },
      },
    });
  }

  getActiveFormats() {
    return this.prisma.format.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    });
  }

  /** Existing cells + neighbours for the seed's skip/overlap pre-check. */
  getShowtimesInRange(roomIds: string[], from: Date, to: Date) {
    return this.prisma.showtime.findMany({
      where: { roomId: { in: roomIds }, date: { gte: from, lte: to } },
      select: {
        id: true,
        roomId: true,
        date: true,
        startTime: true,
        endTime: true,
      },
    });
  }

  createManyShowtimes(
    rows: Prisma.ShowtimeCreateManyInput[],
  ): Promise<Prisma.BatchPayload> {
    return this.prisma.showtime.createMany({ data: rows });
  }

  /** Admin seat detail: every seat of the showtime's room + live status. */
  async getAdminShowtimeSeats(showtimeId: string) {
    const showtime = await this.prisma.showtime.findUnique({
      where: { id: showtimeId },
      select: {
        id: true,
        roomId: true,
        room: { select: { name: true, nameVi: true, seatColumnCount: true } },
      },
    });
    if (!showtime) return null;

    const [configs, seats, bookings] = await Promise.all([
      this.prisma.roomSeatConfig.findMany({
        where: { roomId: showtime.roomId },
        orderBy: [{ rowLabel: 'asc' }, { segmentStart: 'asc' }],
        select: {
          rowLabel: true,
          segmentStart: true,
          segmentEnd: true,
          seatType: { select: { name: true, basePrice: true } },
        },
      }),
      this.prisma.seat.findMany({
        where: { roomId: showtime.roomId },
        select: {
          id: true,
          rowLabel: true,
          seatNumber: true,
          seatType: { select: { name: true, basePrice: true } },
        },
      }),
      this.prisma.bookingSeat.findMany({
        where: {
          booking: {
            showtimeId,
            status: { in: ['pending', 'paid'] },
          },
        },
        select: {
          seatId: true,
          booking: {
            select: {
              status: true,
              ticket: { select: { usedAt: true, status: true } },
            },
          },
        },
      }),
    ]);

    const statusBySeat = new Map<string, 'held' | 'booked' | 'checked_in'>();
    for (const row of bookings) {
      const used =
        row.booking.ticket?.usedAt != null ||
        row.booking.ticket?.status === 'used';
      const status = used
        ? 'checked_in'
        : row.booking.status === 'paid'
          ? 'booked'
          : 'held';
      // checked_in beats booked beats held when a seat appears twice.
      const rank = { free: 0, held: 1, booked: 2, checked_in: 3 } as const;
      const current = statusBySeat.get(row.seatId);
      if (!current || rank[status] > rank[current]) {
        statusBySeat.set(row.seatId, status);
      }
    }

    return { showtime, configs, seats, statusBySeat };
  }
}
