import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { validateEnv } from './config/env.validation';
import { GlobalAuthGuard } from './common/guards/global-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { HealthModule } from './modules/health/health.module';
import { PrismaModule } from './database/prisma/prisma.module';
import { RedisModule } from './integrations/redis/redis.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { MoviesModule } from './modules/movies/movies.module';
import { MovieResearchModule } from './modules/movie-research/movie-research.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { ShowtimesModule } from './modules/showtimes/showtimes.module';
import { CinemasModule } from './modules/cinemas/cinemas.module';
import { GenresModule } from './modules/genres/genres.module';
import { MovieFormatsModule } from './modules/movie-formats/movie-formats.module';
import { AgeRatingsModule } from './modules/age-ratings/age-ratings.module';
import { CastModule } from './modules/cast/cast.module';
import { ComboModule } from './modules/combo/combo.module';
import { FoodModule } from './modules/food/food.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { SeatsModule } from './modules/seats/seats.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { TicketsModule } from './modules/tickets/tickets.module';
import { WishlistModule } from './modules/wishlist/wishlist.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { IdempotencyModule } from './common/idempotency/idempotency.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env.local',
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 100 }]),
    PrismaModule,
    RedisModule,
    AuthModule,
    UsersModule,
    MoviesModule,
    MovieResearchModule,
    ReviewsModule,
    ShowtimesModule,
    ScheduleModule.forRoot(),
    CinemasModule,
    GenresModule,
    MovieFormatsModule,
    AgeRatingsModule,
    CastModule,
    ComboModule,
    FoodModule,
    PaymentsModule,
    SeatsModule,
    BookingsModule,
    TicketsModule,
    WishlistModule,
    NotificationsModule,
    IdempotencyModule,
    DashboardModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: GlobalAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
