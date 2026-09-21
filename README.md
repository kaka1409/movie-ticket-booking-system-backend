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
pnpm prisma migrate dev --name init # run migrations (creates 21 tables)
pnpm prisma db seed                 # seed database (12 movies, 6 cinemas, etc.)
pnpm run start:dev                  # start dev server on port 8080
```

### Environment Variables (.env.local)

```bash
PORT=8080
DATABASE_URL="postgresql://postgres:password@localhost:5432/movie_booking?schema=public"
JWT_SECRET="your-secret-key-here"
JWT_EXPIRES_IN="7d"
```

Convention: `.env.example` (committed, template) and `.env.local` (gitignored, actual values).

### Other Commands

```bash
pnpm build            # production build
pnpm start:dev        # development server
pnpm start:prod       # production server
pnpm lint             # ESLint
pnpm test             # Jest unit tests
pnpm test:e2e         # End-to-end tests
pnpm prisma studio    # open Prisma Studio GUI
```

## Project Structure

```
src/
├── main.ts                    # Bootstrap (port 8080, global prefix /api/v1)
├── app.module.ts              # Root module (ConfigModule, PrismaModule)
├── common/                    # Shared utilities
│   ├── decorators/            # @CurrentUser, @Roles
│   ├── filters/               # HttpExceptionFilter
│   ├── guards/                # JwtAuthGuard, RolesGuard
│   └── interceptors/          # TransformInterceptor
├── config/                    # App configuration
├── database/
│   └── prisma/                # PrismaService + PrismaModule (global)
│       ├── prisma.module.ts
│       └── prisma.service.ts
├── integrations/              # Third-party integrations (email, payment, QR)
└── modules/
    ├── auth/                  # Register, login, JWT, guards, roles
    ├── bookings/              # Booking flow
    ├── cast/                  # Cast members
    ├── checkin/               # QR code check-in
    ├── combo/                 # Combo items
    ├── food/                  # Food items + categories
    ├── movies/                # Movie CRUD
    ├── notifications/         # Notifications
    ├── payments/              # Payment processing
    ├── refunds/               # Refund processing
    ├── reviews/               # Reviews & ratings
    ├── seats/                 # Seat management
    ├── showtimes/             # Showtime management
    ├── tickets/               # Ticket management
    └── users/                 # User profile management
```

## Database

- 21 tables (user, movie, genre, movie_genre, cast_member, movie_cast, cinema, room, seat_type, seat, room_seat_config, showtime, booking, booking_seat, combo, booking_combo, food_item, booking_food, payment, ticket_transfer, refund, review, wishlist, notification)
- Seeded with: 12 movies, 6 cinemas (30 rooms), 2640 seats, 25 showtimes, 4 combos, 8 food items
- Movie model has 3 featured fields: `is_featured` (Boolean), `featured_label` (String), `featured_description` (Text)

## API Endpoints

All endpoints use `/api/v1/` prefix.

| Module | Method | Path | Auth | Description |
|--------|--------|------|------|-------------|
| Auth | POST | `/api/v1/auth/register` | No | Register new user |
| Auth | POST | `/api/v1/auth/login` | No | Login |
| Auth | GET | `/api/v1/auth/profile` | JWT | Get current user profile |
| Movies | GET | `/api/v1/movies` | No | List movies (query: status, genres, rating, format, ageRating) |
| Movies | GET | `/api/v1/movies/:slug` | No | Movie detail (genres, cast) |
| Movies | GET | `/api/v1/movies/featured` | No | Featured movies (label, description + full movie data) |
| Cinemas | GET | `/api/v1/cinemas` | No | List cinemas with rooms |
| Showtimes | GET | `/api/v1/showtimes` | No | List showtimes (query: movieId, date, cinemaId) |
| Seats | GET | `/api/v1/seats` | No | Seat map for showtime |
| Seats | GET | `/api/v1/seats/prices` | No | Seat prices by type |
| Combo | GET | `/api/v1/combos` | No | List combos |
| Food | GET | `/api/v1/food-items` | No | List food items (query: category) |
| Food | GET | `/api/v1/food-categories` | No | List food categories |
| Bookings | POST | `/api/v1/bookings` | JWT | Create booking |
| Bookings | GET | `/api/v1/bookings/:id` | JWT | Get booking detail |
| Payments | POST | `/api/v1/payments/:bookingId/pay` | JWT | Process payment (simulate) |
| Tickets | GET | `/api/v1/tickets/upcoming` | JWT | Upcoming tickets |
| Tickets | GET | `/api/v1/tickets/past` | JWT | Past tickets |
| Tickets | GET | `/api/v1/tickets/:id` | JWT | Ticket detail + qrToken |
| Tickets | POST | `/api/v1/tickets/:id/transfer` | JWT | Create transfer |
| Tickets | DELETE | `/api/v1/tickets/:id/transfer` | JWT | Cancel transfer |
| Tickets | GET | `/api/v1/tickets/:id/eligible-showtimes` | JWT | Eligible showtimes for modify |
| Tickets | PATCH | `/api/v1/tickets/:id/modify` | JWT | Modify showtime/seats |
| Tickets | POST | `/api/v1/tickets/:id/cancel` | JWT | Cancel ticket + refund |
| Check-in | POST | `/api/v1/checkin` | No | Verify QR token, mark used |
| Reviews | GET | `/api/v1/reviews/filters` | No | Review filter options |
| Wishlist | GET | `/api/v1/wishlist` | JWT | Get user wishlist |
| Wishlist | POST | `/api/v1/wishlist/:movieId` | JWT | Add to wishlist |
| Wishlist | DELETE | `/api/v1/wishlist/:movieId` | JWT | Remove from wishlist |
| Notifications | GET | `/api/v1/notifications` | JWT | List notifications |

## Prisma 7 Notes

This project uses Prisma 7 which has breaking changes from Prisma 5/6:

- **Driver adapter required** — `PrismaClient` must be instantiated with a `PrismaPg` adapter
- **Seed config** — Lives in `prisma7.config.ts` under `migrations.seed`, not in `package.json`
- **Generator provider** — Use `prisma-client` (not `prisma-client-js`)
- **No `url` in schema** — Database URL configured in `prisma7.config.ts`, not in `schema.prisma`

## Notes

- Frontend source: `../movie-ticket-booking-system-frontend/`
- Frontend expects API at `http://localhost:8080`
- All API responses match frontend TypeScript types in `features/*/types.ts`
- User field: `fullname` (not `name`) — map to `name` in API responses for frontend
