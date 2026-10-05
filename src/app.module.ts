import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './database/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { MoviesModule } from './modules/movies/movies.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { ShowtimesModule } from './modules/showtimes/showtimes.module';
import { CinemasModule } from './modules/cinemas/cinemas.module';
import { GenresModule } from './modules/genres/genres.module';
import { FormatsModule } from './modules/formats/formats.module';
import { AgeRatingsModule } from './modules/age-ratings/age-ratings.module';
import { ComboModule } from './modules/combo/combo.module';
import { FoodModule } from './modules/food/food.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { SeatsModule } from './modules/seats/seats.module';
import { BookingsModule } from './modules/bookings/bookings.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env.local',
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    MoviesModule,
    ReviewsModule,
    ShowtimesModule,
    ScheduleModule.forRoot(),
    CinemasModule,
    GenresModule,
    FormatsModule,
    AgeRatingsModule,
    ComboModule,
    FoodModule,
    PaymentsModule,
    SeatsModule,
    BookingsModule,
  ],
})
export class AppModule {}
