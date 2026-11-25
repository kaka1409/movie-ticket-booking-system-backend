import { Injectable } from '@nestjs/common';
import { DashboardRepository } from './dashboard.repository';
import { PaymentGatewayRegistry } from 'src/modules/payments/gateways/gateway.registry';
import {
  buildDashboardWindows,
  bucketDateFormat,
  type DashboardRangeKey,
  type DashboardWindow,
} from './utils/dashboard-window.util';
import {
  computeRangeMetrics,
  pendingPaymentsWindow,
  type RangeComputation,
} from './utils/dashboard-metrics.util';
import { todayInZone } from 'src/common/utils/time-zone';
import {
  getShowtimeEnd,
  getShowtimeStart,
} from 'src/common/utils/showtime-time';
import { formatTime } from 'src/common/utils/format-time';
import { pickLocaleText, resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import {
  DashboardMetricsResponseSchema,
  type DashboardMetricsResponse,
} from './schemas/dashboard-metrics.response.schema';
import {
  DashboardTopMoviesResponseSchema,
  type DashboardTopMovie,
} from './schemas/dashboard-top-movies.response.schema';
import {
  DashboardLiveShowtimesResponseSchema,
  type DashboardLiveShowtime,
} from './schemas/dashboard-live-showtimes.response.schema';
import {
  DashboardLiveBookingsResponseSchema,
  type DashboardLiveBooking,
} from './schemas/dashboard-live-bookings.response.schema';
import {
  DashboardActionQueueResponseSchema,
  type DashboardActionQueue,
} from './schemas/dashboard-action-queue.response.schema';
import {
  DashboardPaymentHealthResponseSchema,
  type DashboardPaymentHealth,
} from './schemas/dashboard-payment-health.response.schema';
import type { Prisma } from 'src/generated/prisma/client';
import { toDateKey } from 'src/common/utils/date-key.util';

const DAY_MS = 24 * 60 * 60 * 1000;
const TOP_MOVIES_LIMIT = 5;
const LIVE_BOOKINGS_LIMIT = 5;
const PAYMENT_HEALTH_DAYS = 30;

type OpsShowtimeRow = Prisma.ShowtimeGetPayload<{
  select: {
    id: true;
    date: true;
    startTime: true;
    endTime: true;
    movie: { select: { title: true; posterUrl: true } };
    format: { select: { name: true } };
    room: {
      select: {
        name: true;
        nameVi: true;
        cinema: { select: { name: true } };
        _count: { select: { seats: true } };
      };
    };
  };
}>;

/**
 * Admin dashboard reporting. Read-only aggregates across bookings, payments,
 * tickets, showtimes and catalog tables; every response is zod-parsed at the
 * boundary like the rest of the admin surface.
 */
@Injectable()
export class DashboardService {
  constructor(
    private readonly dashboardRepository: DashboardRepository,
    private readonly gatewayRegistry: PaymentGatewayRegistry,
  ) {}

  /* ── Metrics (KPI + analytics chart) ────────────────────────── */

  /**
   * KPI cards + analytics series for the 7d/30d/12m windows. Each range is
   * computed from its own previous-period window (for deltas) in parallel;
   * open pending payments feed the "payments awaiting action" KPI.
   */
  async getMetrics(): Promise<DashboardMetricsResponse> {
    const windows = buildDashboardWindows();
    const pending = await this.dashboardRepository.getOpenPendingPayments();
    const pendingCreatedAts = pending.map((row) => row.createdAt);

    const computations = await Promise.all(
      (Object.keys(windows) as DashboardRangeKey[]).map((key) =>
        this.computeRange(windows[key]),
      ),
    );
    const byRange = Object.fromEntries(
      (Object.keys(windows) as DashboardRangeKey[]).map((key, index) => [
        key,
        computations[index],
      ]),
    ) as Record<DashboardRangeKey, RangeComputation>;

    const kpiMetric = <K extends keyof RangeComputation['kpi']>(
      pick: (slice: RangeComputation['kpi']) => RangeComputation['kpi'][K],
    ) => ({
      '7d': pick(byRange['7d'].kpi),
      '30d': pick(byRange['30d'].kpi),
      '12m': pick(byRange['12m'].kpi),
    });

    return DashboardMetricsResponseSchema.parse({
      kpi: {
        revenue: kpiMetric((kpi) => kpi.revenue),
        tickets: kpiMetric((kpi) => kpi.tickets),
        concessions: kpiMetric((kpi) => kpi.concessions),
        occupancy: kpiMetric((kpi) => kpi.occupancy),
        avgTicketPrice: kpiMetric((kpi) => kpi.avgTicketPrice),
        attachRate: kpiMetric((kpi) => kpi.attachRate),
        checkinRate: kpiMetric((kpi) => kpi.checkinRate),
        pendingPayments: {
          '7d': pendingPaymentsWindow(windows['7d'], pendingCreatedAts),
          '30d': pendingPaymentsWindow(windows['30d'], pendingCreatedAts),
          '12m': pendingPaymentsWindow(windows['12m'], pendingCreatedAts),
        },
      },
      analytics: {
        range7d: byRange['7d'].analytics,
        range30d: byRange['30d'].analytics,
        range12m: byRange['12m'].analytics,
      },
    });
  }

  private async computeRange(
    window: DashboardWindow,
  ): Promise<RangeComputation> {
    const format = bucketDateFormat(window);
    const [paymentRows, itemRows, occupancyRows, checkinRows] =
      await Promise.all([
        this.dashboardRepository.getPaymentBuckets(
          window.previousStart,
          window.end,
          format,
        ),
        this.dashboardRepository.getBookingItemBuckets(
          window.previousStart,
          window.end,
          format,
        ),
        this.dashboardRepository.getOccupancyRows(
          window.previousDateFrom,
          window.dateTo,
        ),
        this.dashboardRepository.getCheckinRows(
          window.previousDateFrom,
          window.dateTo,
        ),
      ]);

    return computeRangeMetrics(
      window,
      paymentRows,
      itemRows,
      occupancyRows,
      checkinRows,
    );
  }

  /* ── Top box office ─────────────────────────────────────────── */

  /**
   * Top 5 movies by settled revenue over the last 30 cinema days, joined with
   * occupancy (booked/total seats) and localized genre labels.
   */
  async getTopMovies(lang?: SupportedLocale): Promise<DashboardTopMovie[]> {
    const locale = resolveLocale(lang);
    const today = todayInZone();
    const from = new Date(today.getTime() - 30 * DAY_MS);
    const dateFrom = toDateKey(from);
    const dateTo = toDateKey(today);

    const [revenueRows, occupancyRows] = await Promise.all([
      this.dashboardRepository.getMovieRevenueRows(dateFrom, dateTo),
      this.dashboardRepository.getMovieOccupancyRows(dateFrom, dateTo),
    ]);

    const occupancyByMovie = new Map(
      occupancyRows.map((row) => [row.movieId, row]),
    );
    const top = revenueRows.slice(0, TOP_MOVIES_LIMIT);
    const genreRows = await this.dashboardRepository.getMoviesWithGenres(
      top.map((row) => row.movieId),
    );
    const genreByMovie = new Map(
      genreRows.map((movie) => [
        movie.id,
        movie.genres
          .map((entry) =>
            pickLocaleText(entry.genre.name, entry.genre.nameVi, locale),
          )
          .filter((name): name is string => Boolean(name))
          .join(', '),
      ]),
    );

    return DashboardTopMoviesResponseSchema.parse(
      top.map((row, index) => {
        const occupancy = occupancyByMovie.get(row.movieId);
        const occupancyRate =
          occupancy && occupancy.totalSeats > 0
            ? Math.round((occupancy.bookedSeats / occupancy.totalSeats) * 100)
            : 0;
        return {
          rank: index + 1,
          id: row.movieId,
          title: row.title,
          slug: row.slug,
          posterUrl: row.posterUrl,
          genre: genreByMovie.get(row.movieId) ?? '',
          revenue: Math.round(row.revenue),
          ticketsSold: row.ticketsSold,
          occupancyRate,
        };
      }),
    );
  }

  /* ── Live operations ────────────────────────────────────────── */

  /**
   * Ops board for today + yesterday: every showtime still running or upcoming,
   * with booked/checked-in seat counts and a fill-based status
   * (selling → almost_full → sold_out → in_screen → ended).
   */
  async getLiveShowtimes(): Promise<DashboardLiveShowtime[]> {
    const now = new Date();
    const today = todayInZone(now);
    const yesterday = new Date(today.getTime() - DAY_MS);

    const rows = await this.dashboardRepository.getShowtimesForOps([
      yesterday,
      today,
    ]);
    if (rows.length === 0) return [];

    const ids = rows.map((row) => row.id);
    const [bookedRows, checkedInRows] = await Promise.all([
      this.dashboardRepository.getShowtimeBookedSeats(ids),
      this.dashboardRepository.getShowtimeCheckedInSeats(ids),
    ]);
    const bookedById = new Map(
      bookedRows.map((row) => [row.showtimeId, row.seats]),
    );
    const checkedById = new Map(
      checkedInRows.map((row) => [row.showtimeId, row.seats]),
    );

    const isToday = (row: OpsShowtimeRow) =>
      row.date.getTime() === today.getTime();

    const items = rows.flatMap((row) => {
      const start = getShowtimeStart(row);
      const end = getShowtimeEnd(row);
      // Yesterday's row only stays on the board while its film still runs.
      if (!isToday(row) && end.getTime() <= now.getTime()) return [];
      const totalSeats = row.room._count.seats;
      const bookedSeats = bookedById.get(row.id) ?? 0;
      const fill = totalSeats > 0 ? bookedSeats / totalSeats : 0;
      const status: DashboardLiveShowtime['status'] =
        end.getTime() <= now.getTime()
          ? 'ended'
          : start.getTime() <= now.getTime()
            ? 'in_screen'
            : fill >= 1
              ? 'sold_out'
              : fill >= 0.9
                ? 'almost_full'
                : 'selling';
      return [
        {
          start,
          item: {
            id: row.id,
            startTime: formatTime(row.startTime),
            endTime: formatTime(row.endTime),
            movieTitle: row.movie.title,
            posterUrl: row.movie.posterUrl,
            cinemaName: row.room.cinema.name,
            roomName: row.room.name,
            roomNameVi: row.room.nameVi,
            format: row.format.name,
            bookedSeats,
            checkedInSeats: checkedById.get(row.id) ?? 0,
            totalSeats,
            status,
          } satisfies DashboardLiveShowtime,
        },
      ];
    });

    items.sort((a, b) => a.start.getTime() - b.start.getTime());
    return DashboardLiveShowtimesResponseSchema.parse(
      items.map((entry) => entry.item),
    );
  }

  /** Most recent bookings for the live feed; `bookingCode` prefers the payment transaction ref over the raw id. */
  async getLiveBookings(): Promise<DashboardLiveBooking[]> {
    const rows =
      await this.dashboardRepository.getRecentBookings(LIVE_BOOKINGS_LIMIT);

    return DashboardLiveBookingsResponseSchema.parse(
      rows.map((booking) => {
        const payment = booking.payments[0];
        return {
          id: booking.id,
          bookingCode:
            payment?.transactionRef ?? booking.id.slice(0, 8).toUpperCase(),
          customerName: booking.contactName ?? booking.user.fullname,
          customerPhone: booking.contactPhone,
          customerAvatarUrl: booking.user.avatarUrl,
          movieTitle: booking.showtime.movie.title,
          moviePosterUrl: booking.showtime.movie.posterUrl,
          cinemaName: booking.showtime.room.cinema.name,
          roomName: booking.showtime.room.name,
          roomNameVi: booking.showtime.room.nameVi,
          showtime: {
            date: toDateKey(booking.showtime.date),
            startTime: formatTime(booking.showtime.startTime),
          },
          seatCount: booking.seats.length,
          comboCount: booking.combos.reduce(
            (total, combo) => total + combo.quantity,
            0,
          ),
          totalAmount: Math.round(Number(booking.totalPrice)),
          paymentMethod: payment?.method ?? null,
          paymentStatus: payment?.status ?? null,
          status:
            booking.status === 'paid'
              ? ('paid' as const)
              : booking.status === 'pending'
                ? ('holding' as const)
                : ('cancelled' as const),
          createdAt: booking.createdAt.toISOString(),
        };
      }),
    );
  }

  /* ── Action queue ───────────────────────────────────────────── */

  /** Counts of items waiting on an admin decision (payments, refunds, transfers, review moderation, bans). */
  async getActionQueue(): Promise<DashboardActionQueue> {
    const [
      pendingPayments,
      pendingRefunds,
      awaitingTransfers,
      deletedReviews,
      bannedUsers,
    ] = await Promise.all([
      this.dashboardRepository.countPendingPayments(),
      this.dashboardRepository.countOpenRefunds(),
      this.dashboardRepository.countOpenTransfers(),
      this.dashboardRepository.countDeletedReviews(),
      this.dashboardRepository.countBannedUsers(),
    ]);

    return DashboardActionQueueResponseSchema.parse({
      pendingPayments,
      pendingRefunds,
      awaitingTransfers,
      deletedReviews,
      bannedUsers,
      asOf: new Date().toISOString(),
    });
  }

  /* ── Payment health ─────────────────────────────────────────── */

  /**
   * Per-method payment stats for the last 30 days (success/failed/pending/
   * expired counts + settled revenue), merged with the catalog rows so a
   * method with zero traffic still appears.
   */
  async getPaymentHealth(): Promise<DashboardPaymentHealth> {
    const since = new Date(Date.now() - PAYMENT_HEALTH_DAYS * DAY_MS);
    const [options, statRows] = await Promise.all([
      this.dashboardRepository.getPaymentMethodOptions(),
      this.dashboardRepository.getPaymentHealthRows(since),
    ]);

    const statsByMethod = new Map<
      string,
      {
        success: number;
        failed: number;
        pending: number;
        expired: number;
        revenue: number;
      }
    >();
    for (const row of statRows) {
      const stats = statsByMethod.get(row.method) ?? {
        success: 0,
        failed: 0,
        pending: 0,
        expired: 0,
        revenue: 0,
      };
      if (row.status === 'success') stats.success += row.count;
      else if (row.status === 'failed') stats.failed += row.count;
      else if (row.status === 'pending') stats.pending += row.count;
      else if (row.status === 'expired') stats.expired += row.count;
      stats.revenue += row.revenue;
      statsByMethod.set(row.method, stats);
    }

    const emptyStats = {
      success: 0,
      failed: 0,
      pending: 0,
      expired: 0,
      revenue: 0,
    };

    return DashboardPaymentHealthResponseSchema.parse({
      demoMode: this.gatewayRegistry.isSimulated,
      methods: options.map((option) => ({
        id: option.id,
        nameEn: option.nameEn,
        nameVi: option.nameVi,
        descriptionEn: option.descriptionEn,
        descriptionVi: option.descriptionVi,
        sortOrder: option.sortOrder,
        isActive: option.isActive,
        adapterEnabled: this.gatewayRegistry.isEnabled(option.id),
        stats: {
          ...(statsByMethod.get(option.id) ?? emptyStats),
          revenue: Math.round(
            (statsByMethod.get(option.id) ?? emptyStats).revenue,
          ),
        },
      })),
    });
  }
}
