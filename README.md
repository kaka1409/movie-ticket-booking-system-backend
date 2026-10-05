# PrimeSeat - Backend

Backend API server for PrimeSeat movie ticket booking system. Built with NestJS, PostgreSQL, and Prisma ORM. Provides RESTful API endpoints for the PrimeSeat frontend application.

## Tech Stack

- **NestJS 11** (Node.js framework)
- **TypeScript**
- **PostgreSQL** (database)
- **Prisma 7** (ORM — `prisma-client` provider with driver adapter)
- **JWT** (`@nestjs/jwt` + `passport` + `passport-jwt`) (authentication)
- **bcrypt** (password hashing)
- **class-validator + class-transformer** (DTO validation)
- **@nestjs/swagger** (API documentation)

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm
- PostgreSQL running locally

### Install & Run

```bash
pnpm install
cp .env.example .env.local          # configure database URL + JWT secret
# Edit .env.local with your actual DATABASE_URL
pnpm prisma generate                # generate Prisma Client
pnpm prisma migrate dev           # apply all migrations (creates 27 tables)
pnpm prisma db seed                 # seed database (12 movies, 6 cinemas, etc.)
pnpm run start:dev                  # start dev server on port 8080
```

### Environment Variables (.env.local)

```bash
PORT=8080
DATABASE_URL="postgresql://postgres:password@localhost:5432/movie_booking?schema=public"
JWT_SECRET="your-secret-key-here"
JWT_EXPIRES_IN="7d"
REFRESH_TOKEN_SECRET="your-refresh-token-secret-here"
REFRESH_TOKEN_EXPIRES_IN="30d"
```

Convention: `.env.example` (committed, template) and `.env.local` (gitignored, actual values).

### Other Commands

```bash
pnpm build            # production build
pnpm start:dev        # development server
pnpm start:prod       # production server
pnpm lint             # ESLint
pnpm test             # Jest unit tests (no tests yet — currently fails)
pnpm test:e2e         # End-to-end tests
pnpm prisma studio    # open Prisma Studio GUI
```

## Project Structure

```
src/
├── main.ts                    # Bootstrap (port 8080, global prefix /api/v1)
├── app.module.ts              # Root module (ConfigModule, PrismaModule)
├── common/                    # Shared utilities
│   ├── constants/             # App constants
│   ├── decorators/            # @CurrentUser, @Roles
│   ├── filters/               # HttpExceptionFilter
│   ├── guards/                # JwtAuthGuard, RolesGuard
│   ├── interceptors/          # TransformInterceptor
│   ├── middlewares/           # Custom middlewares
│   ├── pipes/                 # Validation pipes
│   ├── response/              # SuccessResponse wrapper
│   └── utils/                 # (empty)
├── config/                    # App configuration
├── database/
│   └── prisma/                # PrismaService + PrismaModule (global)
│       ├── prisma.module.ts
│       └── prisma.service.ts
├── integrations/              # Third-party integrations — all empty (planned)
│   ├── email/  momo/  qr/  vnpay/
└── modules/
    ├── auth/                  # ✅ register, login, logout, refresh (cookie flow)
    ├── users/                 # ✅ get/update current user profile
    ├── movies/                # ✅ list with filters, detail by slug
    ├── genres/                # ✅ genre filter options
    ├── formats/               # ✅ format filter options
    ├── age-ratings/           # ✅ age rating filter options
    ├── cinemas/               # ✅ cinema list + detail
    ├── showtimes/             # ✅ list by movie/date, dates, detail
    ├── reviews/               # ✅ review CRUD + filter options
    ├── bookings/              # ⬜ planned (empty)
    ├── cast/                  # ⬜ planned (empty)
    ├── combo/                 # ⬜ planned (empty)
    ├── notifications/         # ⬜ planned (empty)
    ├── payments/              # ⬜ planned (empty)
    ├── refunds/               # ⬜ planned (empty)
    ├── seats/                 # ⬜ planned (empty)
    └── tickets/               # ⬜ planned (empty)
```

> `checkin/` and `food/` do not exist yet; `bookings`, `cast`, `combo`, `notifications`, `payments`, `refunds`, `seats`, `tickets` are empty placeholder directories.

## Database

- 27 tables (user, refresh_token, movie, genre, movie_genre, format, age_rating, cast_member, movie_cast, cinema, room, seat_type, seat, room_seat_config, showtime, booking, booking_seat, combo, booking_combo, food_item, booking_food, payment, ticket_transfer, refund, review, wishlist, notification)
- `format` and `age_rating` tables exist but are **not seeded yet** — their lookup endpoints return empty arrays until seeds are added
- Seeded with: 12 movies, 6 cinemas (30 rooms), 2640 seats, 25 showtimes, 4 combos, 8 food items
- Movie model has 3 featured fields: `is_featured` (Boolean), `featured_label` (String), `featured_description` (Text)

## API Endpoints

All endpoints use `/api/v1/` prefix.

### Implemented

| Module | Method | Path | Auth | Description |
|--------|--------|------|------|-------------|
| Auth | POST | `/api/v1/auth/register` | No | Register new user — returns accessToken + user |
| Auth | POST | `/api/v1/auth/login` | No | Login — returns accessToken + user, sets httpOnly `refreshToken` cookie |
| Auth | POST | `/api/v1/auth/refresh` | No | Rotate refresh cookie → new accessToken + user |
| Auth | POST | `/api/v1/auth/logout` | No | Revoke refresh token, clear cookie |
| User | GET | `/api/v1/user` | JWT | Get current user profile |
| User | PATCH | `/api/v1/user` | JWT | Update current user profile |
| Movies | GET | `/api/v1/movies` | No | List movies (query: status, search, genres, rating, durationMin, durationMax, format, ageRating, releaseFrom, releaseTo, featured, page, limit) |
| Movies | GET | `/api/v1/movies/:slug` | No | Movie detail (genres, cast) |
| Genres | GET | `/api/v1/genres` | No | Active genres (filter options) |
| Formats | GET | `/api/v1/formats` | No | Active showtime formats (filter options — empty until seeded) |
| Age Ratings | GET | `/api/v1/age-ratings` | No | Active age ratings (filter options — empty until seeded) |
| Cinemas | GET | `/api/v1/cinemas` | No | List cinemas with rooms |
| Cinemas | GET | `/api/v1/cinemas/:id` | No | Cinema detail by ID (with rooms) |
| Showtimes | GET | `/api/v1/showtimes` | No | Showtimes for a movie + date, grouped by cinema (query: movieSlug, date, cinemaId) |
| Showtimes | GET | `/api/v1/showtimes/dates` | No | Available showtime dates for a movie (query: movieSlug) |
| Showtimes | GET | `/api/v1/showtimes/:id` | No | Showtime detail by ID |
| Reviews | GET | `/api/v1/reviews` | No | Paginated reviews for a movie + rating summary (query: movieSlug, sort, pagination) |
| Reviews | GET | `/api/v1/reviews/filters` | No | Review filter options |
| Reviews | POST | `/api/v1/reviews` | JWT | Create review (movieSlug, rating, comment) |
| Reviews | PATCH | `/api/v1/reviews/:reviewId` | JWT | Update own review |
| Reviews | DELETE | `/api/v1/reviews/:reviewId` | JWT | Delete own review |
| Seats | GET | `/api/v1/seats?showtimeId=` | No (optional identity) | Seat map for showtime (prices + maxSeats + holdTTL embedded — contract §4.1) |
| Seat holds | PUT / GET / DELETE | `/api/v1/seat-holds` | JWT | Soft seat hold with TTL (contract §4.6–4.8) |
| Combo | GET | `/api/v1/combos` | No | List combos |
| Food | GET | `/api/v1/food-items` | No | List food items (query: category) |
| Food | GET | `/api/v1/food-categories` | No | List food categories |
| Bookings | POST | `/api/v1/bookings` | JWT | Create booking (contract §4.9) |
| Bookings | GET | `/api/v1/bookings/:id` | JWT or refresh cookie | Get booking detail (contract §4.11) |
| Payments | GET | `/api/v1/payment-methods` | No | Static payment-method catalog |
| Payments | POST | `/api/v1/payments/:bookingId/pay` | JWT | Process payment (simulate, contract §4.10) |

### Planned (not implemented yet)

| Module | Method | Path | Auth | Description |
|--------|--------|------|------|-------------|
| Tickets | GET | `/api/v1/tickets/upcoming` | JWT | Upcoming tickets |
| Tickets | GET | `/api/v1/tickets/past` | JWT | Past tickets |
| Tickets | GET | `/api/v1/tickets/:id` | JWT | Ticket detail + qrToken |
| Tickets | POST | `/api/v1/tickets/:id/transfer` | JWT | Create transfer |
| Tickets | DELETE | `/api/v1/tickets/:id/transfer` | JWT | Cancel transfer |
| Tickets | GET | `/api/v1/tickets/:id/eligible-showtimes` | JWT | Eligible showtimes for modify |
| Tickets | PATCH | `/api/v1/tickets/:id/modify` | JWT | Modify showtime/seats |
| Tickets | POST | `/api/v1/tickets/:id/cancel` | JWT | Cancel ticket + refund |
| Check-in | POST | `/api/v1/checkin` | No | Verify QR token, mark used |
| Wishlist | GET | `/api/v1/wishlist` | JWT | Get user wishlist |
| Wishlist | POST | `/api/v1/wishlist/:movieId` | JWT | Add to wishlist |
| Wishlist | DELETE | `/api/v1/wishlist/:movieId` | JWT | Remove from wishlist |
| Notifications | GET | `/api/v1/notifications` | JWT | List notifications |

> Booking-flow design (schema, concurrency, error codes, FE impact): [`docs/booking-api-contract.md`](docs/booking-api-contract.md).

## Prisma 7 Notes

This project uses Prisma 7 which has breaking changes from Prisma 5/6:

- **Driver adapter required** — `PrismaClient` must be instantiated with a `PrismaPg` adapter
- **Seed config** — Lives in `prisma7.config.ts` under `migrations.seed`, not in `package.json`
- **Generator provider** — Use `prisma-client` (not `prisma-client-js`)
- **No `url` in schema** — Database URL configured in `prisma7.config.ts`, not in `schema.prisma`

## Notes

- Frontend source: `../movie-ticket-booking-system-frontend/`
- Frontend expects API at `http://localhost:8080`
- Implemented endpoints match frontend TypeScript types in `features/*/types.ts`
- User field: `fullname` (not `name`) — map to `name` in API responses for frontend
