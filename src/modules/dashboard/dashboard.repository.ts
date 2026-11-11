import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { CINEMA_TIME_ZONE } from 'src/common/utils/time-zone';
import type { PaymentBucketRow } from './interfaces/payment-bucket-row.interface';
import type { BookingItemBucketRow } from './interfaces/booking-item-bucket-row.interface';
import type { OccupancyRow } from './interfaces/occupancy-row.interface';
import type { CheckinRow } from './interfaces/checkin-row.interface';
import type { MovieRevenueRow } from './interfaces/movie-revenue-row.interface';
import type { MovieOccupancyRow } from './interfaces/movie-occupancy-row.interface';
import type { PaymentHealthRow } from './interfaces/payment-health-row.interface';
import type { ShowtimeSeatCountRow } from './interfaces/showtime-seat-count-row.interface';

/**
 * Read-only reporting repository. Every dashboard number is an aggregate, and
 * Prisma `groupBy` cannot bucket timestamps, so the time-series reads go through
 * `$queryRaw` with the bucket pattern passed as a parameter. Money columns are
 * `numeric` — every SUM is cast to `float8`/`int` so the pg driver hands back
 * JS numbers instead of strings. All other reads stay on model queries.
 */
@Injectable()
export class DashboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Successful booking-kind payments bucketed by cinema wall-clock time. */
  getPaymentBuckets(
    from: Date,
    to: Date,
    format: string,
  ): Promise<PaymentBucketRow[]> {
    return this.prisma.$queryRaw<PaymentBucketRow[]>`
      SELECT to_char(COALESCE(p.paid_at, p.created_at) AT TIME ZONE ${CINEMA_TIME_ZONE}, ${format}) AS bucket,
             COALESCE(SUM(p.amount), 0)::float8 AS revenue,
             COUNT(*)::int AS payments
      FROM payment p
      WHERE p.status = 'success'
        AND p.kind = 'booking'
        AND COALESCE(p.paid_at, p.created_at) >= ${from}
        AND COALESCE(p.paid_at, p.created_at) < ${to}
      GROUP BY 1
      ORDER BY 1`;
  }

  /**
   * Paid bookings (one row per booking, at its earliest in-window success
   * payment) with itemized seat/F&B revenue. `booking.status='paid'` is the
   * settled flag; the payment join only supplies the business timestamp.
   */
  getBookingItemBuckets(
    from: Date,
    to: Date,
    format: string,
  ): Promise<BookingItemBucketRow[]> {
    return this.prisma.$queryRaw<BookingItemBucketRow[]>`
      WITH paid AS (
        SELECT DISTINCT ON (b.id)
               b.id AS booking_id,
               COALESCE(p.paid_at, p.created_at) AS paid_at
        FROM booking b
        JOIN payment p
          ON p.booking_id = b.id
         AND p.status = 'success'
         AND p.kind = 'booking'
        WHERE b.status = 'paid'
          AND COALESCE(p.paid_at, p.created_at) >= ${from}
          AND COALESCE(p.paid_at, p.created_at) < ${to}
        ORDER BY b.id, COALESCE(p.paid_at, p.created_at) ASC
      ),
      items AS (
        SELECT pb.booking_id,
               pb.paid_at,
               (SELECT COALESCE(SUM(bs.price), 0) FROM booking_seat bs WHERE bs.booking_id = pb.booking_id) AS ticket_revenue,
               (SELECT COUNT(*) FROM booking_seat bs WHERE bs.booking_id = pb.booking_id)::int AS seats,
               (SELECT COALESCE(SUM(bc.price * bc.quantity), 0) FROM booking_combo bc WHERE bc.booking_id = pb.booking_id)
               + (SELECT COALESCE(SUM(bf.price * bf.quantity), 0) FROM booking_food bf WHERE bf.booking_id = pb.booking_id) AS fnb_revenue,
               EXISTS (SELECT 1 FROM booking_combo bc WHERE bc.booking_id = pb.booking_id) AS has_combo
        FROM paid pb
      )
      SELECT to_char(i.paid_at AT TIME ZONE ${CINEMA_TIME_ZONE}, ${format}) AS bucket,
             COUNT(*)::int AS bookings,
             COALESCE(SUM(i.ticket_revenue), 0)::float8 AS "ticketRevenue",
             COALESCE(SUM(i.fnb_revenue), 0)::float8 AS "fnbRevenue",
             COALESCE(SUM(i.seats), 0)::int AS seats,
             COUNT(*) FILTER (WHERE i.has_combo)::int AS "withCombo"
      FROM items i
      GROUP BY 1
      ORDER BY 1`;
  }

  /** Room capacity vs paid-booked seats per cinema date. */
  getOccupancyRows(dateFrom: string, dateTo: string): Promise<OccupancyRow[]> {
    return this.prisma.$queryRaw<OccupancyRow[]>`
      SELECT s.date::text AS day,
             SUM((SELECT COUNT(*) FROM seat st WHERE st.room_id = s.room_id))::int AS "totalSeats",
             COALESCE(SUM(bk.booked), 0)::int AS "bookedSeats"
      FROM showtime s
      LEFT JOIN (
        SELECT b.showtime_id, COUNT(*) AS booked
        FROM booking_seat bs
        JOIN booking b ON b.id = bs.booking_id
        WHERE b.status = 'paid'
        GROUP BY b.showtime_id
      ) bk ON bk.showtime_id = s.id
      WHERE s.date >= ${dateFrom}::date AND s.date <= ${dateTo}::date
      GROUP BY s.date
      ORDER BY 1`;
  }

  /** Ticket check-in counts per cinema date (attendable statuses only). */
  getCheckinRows(dateFrom: string, dateTo: string): Promise<CheckinRow[]> {
    return this.prisma.$queryRaw<CheckinRow[]>`
      SELECT s.date::text AS day,
             COUNT(t.id)::int AS total,
             COUNT(t.used_at)::int AS used
      FROM ticket t
      JOIN booking b ON b.id = t.booking_id
      JOIN showtime s ON s.id = b.showtime_id
      WHERE s.date >= ${dateFrom}::date AND s.date <= ${dateTo}::date
        AND t.status IN ('active', 'used', 'expired')
      GROUP BY s.date
      ORDER BY 1`;
  }

  /** Currently-open booking payment intents — the pending-payments KPI. */
  getOpenPendingPayments() {
    return this.prisma.payment.findMany({
      where: { status: 'pending', kind: 'booking' },
      select: { createdAt: true },
    });
  }

  /** Per-movie seat revenue over paid bookings on showtimes in the window. */
  getMovieRevenueRows(
    dateFrom: string,
    dateTo: string,
  ): Promise<MovieRevenueRow[]> {
    return this.prisma.$queryRaw<MovieRevenueRow[]>`
      SELECT m.id AS "movieId",
             m.title,
             m.slug,
             m.poster_url AS "posterUrl",
             COALESCE(SUM(items.ticket_revenue), 0)::float8 AS revenue,
             COALESCE(SUM(items.seats), 0)::int AS "ticketsSold"
      FROM booking b
      JOIN showtime s ON s.id = b.showtime_id
      JOIN movie m ON m.id = s.movie_id
      JOIN LATERAL (
        SELECT COALESCE(SUM(bs.price), 0) AS ticket_revenue,
               COUNT(*) AS seats
        FROM booking_seat bs
        WHERE bs.booking_id = b.id
      ) items ON true
      WHERE b.status = 'paid'
        AND s.date >= ${dateFrom}::date AND s.date <= ${dateTo}::date
      GROUP BY m.id, m.title, m.slug, m.poster_url
      ORDER BY revenue DESC`;
  }

  /** Per-movie room capacity vs paid bookings over the same window. */
  getMovieOccupancyRows(
    dateFrom: string,
    dateTo: string,
  ): Promise<MovieOccupancyRow[]> {
    return this.prisma.$queryRaw<MovieOccupancyRow[]>`
      SELECT m.id AS "movieId",
             SUM((SELECT COUNT(*) FROM seat st WHERE st.room_id = s.room_id))::int AS "totalSeats",
             COALESCE(SUM(bk.booked), 0)::int AS "bookedSeats"
      FROM showtime s
      JOIN movie m ON m.id = s.movie_id
      LEFT JOIN (
        SELECT b.showtime_id, COUNT(*) AS booked
        FROM booking_seat bs
        JOIN booking b ON b.id = bs.booking_id
        WHERE b.status = 'paid'
        GROUP BY b.showtime_id
      ) bk ON bk.showtime_id = s.id
      WHERE s.date >= ${dateFrom}::date AND s.date <= ${dateTo}::date
      GROUP BY m.id`;
  }

  /** Genre names per movie for the box-office rows (localized at the edge). */
  getMoviesWithGenres(movieIds: string[]) {
    return this.prisma.movie.findMany({
      where: { id: { in: movieIds } },
      select: {
        id: true,
        genres: {
          select: { genre: { select: { name: true, nameVi: true } } },
        },
      },
    });
  }

  /** Showtimes on the given cinema dates with room capacity + labels. */
  getShowtimesForOps(dates: Date[]) {
    return this.prisma.showtime.findMany({
      where: { date: { in: dates } },
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        movie: { select: { title: true, posterUrl: true } },
        format: { select: { name: true } },
        room: {
          select: {
            name: true,
            nameVi: true,
            cinema: { select: { name: true } },
            _count: { select: { seats: true } },
          },
        },
      },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  /** Paid-booked seat counts per showtime. */
  getShowtimeBookedSeats(
    showtimeIds: string[],
  ): Promise<ShowtimeSeatCountRow[]> {
    if (showtimeIds.length === 0) return Promise.resolve([]);
    return this.prisma.$queryRaw<ShowtimeSeatCountRow[]>`
      SELECT b.showtime_id AS "showtimeId", COUNT(*)::int AS seats
      FROM booking_seat bs
      JOIN booking b ON b.id = bs.booking_id
      WHERE b.status = 'paid'
        AND b.showtime_id IN (${Prisma.join(showtimeIds)})
      GROUP BY 1`;
  }

  /** Checked-in seat counts per showtime (ticket.used_at set). */
  getShowtimeCheckedInSeats(
    showtimeIds: string[],
  ): Promise<ShowtimeSeatCountRow[]> {
    if (showtimeIds.length === 0) return Promise.resolve([]);
    return this.prisma.$queryRaw<ShowtimeSeatCountRow[]>`
      SELECT b.showtime_id AS "showtimeId", COUNT(*)::int AS seats
      FROM ticket t
      JOIN booking b ON b.id = t.booking_id
      WHERE t.used_at IS NOT NULL
        AND b.showtime_id IN (${Prisma.join(showtimeIds)})
      GROUP BY 1`;
  }

  /** Latest bookings for the live feed, with payment + ticket state. */
  getRecentBookings(take: number) {
    return this.prisma.booking.findMany({
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        id: true,
        status: true,
        totalPrice: true,
        createdAt: true,
        contactName: true,
        contactPhone: true,
        user: { select: { fullname: true, avatarUrl: true } },
        showtime: {
          select: {
            date: true,
            startTime: true,
            movie: { select: { title: true, posterUrl: true } },
            room: {
              select: {
                name: true,
                nameVi: true,
                cinema: { select: { name: true } },
              },
            },
          },
        },
        seats: { select: { seatId: true } },
        combos: { select: { quantity: true } },
        payments: {
          where: { kind: 'booking' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { method: true, status: true, transactionRef: true },
        },
      },
    });
  }

  /* ── Action queue counts ────────────────────────────────────── */

  countPendingPayments() {
    return this.prisma.payment.count({
      where: { status: 'pending', kind: 'booking' },
    });
  }

  countOpenRefunds() {
    return this.prisma.refund.count({
      where: { status: { in: ['pending', 'processing'] } },
    });
  }

  countOpenTransfers() {
    return this.prisma.ticketTransfer.count({
      where: { status: { in: ['pending', 'awaiting_payment'] } },
    });
  }

  countDeletedReviews() {
    return this.prisma.review.count({ where: { deletedAt: { not: null } } });
  }

  countBannedUsers() {
    return this.prisma.user.count({ where: { status: 'banned' } });
  }

  /* ── Payment health ─────────────────────────────────────────── */

  getPaymentMethodOptions() {
    return this.prisma.paymentMethodOption.findMany({
      orderBy: { sortOrder: 'asc' },
    });
  }

  /** Booking-kind payment attempts per method+status since `since`. */
  getPaymentHealthRows(since: Date): Promise<PaymentHealthRow[]> {
    return this.prisma.$queryRaw<PaymentHealthRow[]>`
      SELECT method,
             status,
             COUNT(*)::int AS count,
             COALESCE(SUM(amount) FILTER (WHERE status = 'success'), 0)::float8 AS revenue
      FROM payment
      WHERE kind = 'booking' AND created_at >= ${since}
      GROUP BY method, status`;
  }
}
