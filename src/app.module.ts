import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { validateEnv } from './config/env.validation';
import { GlobalAuthGuard } from './common/guards/global-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import type { RequestWithId } from './common/middlewares/request-id.middleware';
import { randomUUID } from 'crypto';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { HealthModule } from './modules/health/health.module';
import { PrismaModule } from './database/prisma/prisma.module';
import { RedisModule } from './integrations/redis/redis.module';
import { MailModule } from './integrations/mail/mail.module';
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
import { ContactModule } from './modules/contact/contact.module';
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
    // Structured request logging. Everything the app already logs through
    // `new Logger(...)` lands here too once `app.useLogger` points at it, so no
    // service needs to change.
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const nodeEnv = config.get<string>('NODE_ENV') ?? 'development';
        const isProduction = nodeEnv === 'production';

        return {
          pinoHttp: {
            level: isProduction ? 'info' : 'debug',
            // Pretty lines for a human at the terminal; newline JSON in
            // production (one object per line, what a shipper parses).
            transport: isProduction
              ? undefined
              : {
                  target: 'pino-pretty',
                  options: {
                    singleLine: true,
                    translateTime: 'SYS:HH:MM:ss.l',
                  },
                },
            // The bearer token and the refresh cookie ARE the session: never let
            // them reach a log file, and never the cookie we hand back.
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'res.headers["set-cookie"]',
              ],
              censor: '[redacted]',
            },
            // `RequestIdMiddleware` is registered before Nest's middleware, so
            // its correlation id is already on the request; only a request that
            // somehow skipped it gets a fresh one.
            genReqId: (req) => (req as RequestWithId).requestId ?? randomUUID(),
            // Health probes are polled every few seconds — logging them buries
            // the traffic that matters.
            autoLogging: {
              ignore: (req) => req.url?.startsWith('/api/v1/health') ?? false,
            },
            // Attach the caller when the global guard resolved it; anonymous
            // requests simply have no field.
            customProps: (req) => {
              const user = (req as { user?: { id?: string } }).user;
              return user?.id ? { userId: user.id } : {};
            },
          },
        };
      },
    }),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 100 }]),
    PrismaModule,
    RedisModule,
    MailModule,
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
    ContactModule,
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
