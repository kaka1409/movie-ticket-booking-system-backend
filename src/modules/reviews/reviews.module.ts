import { Module } from '@nestjs/common';
import { AdminReviewsController } from './controllers/admin-reviews.controller';
import { ReviewsController } from './controllers/reviews.controller';
import { ReviewsRepository } from './reviews.repository';
import { ReviewsService } from './reviews.service';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';
import { MoviesModule } from 'src/modules/movies/movies.module';
import { NotificationsModule } from 'src/modules/notifications/notifications.module';

@Module({
  // A review write recomputes `movie.rating` inside its own transaction.
  imports: [
    CacheModule,
    AdminReadAuthModule,
    MoviesModule,
    NotificationsModule,
  ],
  controllers: [ReviewsController, AdminReviewsController],
  providers: [ReviewsService, ReviewsRepository],
})
export class ReviewsModule {}
