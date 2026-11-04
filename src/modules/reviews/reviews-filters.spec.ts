import { ReviewsService } from './reviews.service';

// Only the constructor signature matters here — mock the injected modules so
// the ESM-only Prisma/Redis chains never load.
jest.mock('./reviews.repository', () => ({
  ReviewsRepository: class ReviewsRepository {},
}));
jest.mock('src/modules/movies/movies.service', () => ({
  MoviesService: class MoviesService {},
}));
jest.mock('src/common/cache/cache-invalidation.service', () => ({
  CacheInvalidationService: class CacheInvalidationService {},
}));
jest.mock('src/modules/notifications/notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));

describe('ReviewsService.getReviewSortOptions', () => {
  const service = new ReviewsService(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );

  it('returns English labels by default', () => {
    expect(service.getReviewSortOptions()).toEqual([
      { key: 'recent', label: 'Recent' },
      { key: 'helpful', label: 'Most Helpful' },
      { key: 'highest', label: 'Highest Rated' },
      { key: 'lowest', label: 'Lowest Rated' },
    ]);
  });

  it('returns Vietnamese labels for vn', () => {
    expect(service.getReviewSortOptions('vn')).toEqual([
      { key: 'recent', label: 'Gần đây' },
      { key: 'helpful', label: 'Hữu ích nhất' },
      { key: 'highest', label: 'Đánh giá cao nhất' },
      { key: 'lowest', label: 'Đánh giá thấp nhất' },
    ]);
  });
});
