# AGENTS.md

## Commands

```bash
pnpm start:dev        # start dev server with watch (port 8080)
pnpm build            # production build
pnpm start:prod       # production server
pnpm lint             # ESLint
pnpm test             # Jest unit tests
pnpm test:e2e         # End-to-end tests
pnpm prisma generate  # regenerate Prisma client
pnpm prisma migrate dev --name <name>  # create migration
pnpm db:migrate -- --name <name>       # same via package script; without --name Prisma prompts for it interactively
pnpm prisma studio    # open Prisma Studio GUI
```

## Architecture

- Deep dive: [`docs/architecture.md`](docs/architecture.md) — layering, request lifecycle, auth flows, background jobs, config
- NestJS 11 + TypeScript — modular architecture under `src/modules/`
- Port: 8080 (matches frontend BACKEND_URL)
- Global prefix: `/api/v1` (all routes prefixed automatically)
- Validation: class-validator + class-transformer with `ValidationPipe({ whitelist: true, transform: true })`
- CORS: enabled (for frontend dev server)

## Project Structure

```
src/
├── main.ts                    # Bootstrap, global prefix, CORS, ValidationPipe
├── app.module.ts              # Root module (ConfigModule, PrismaModule)
├── common/
│   ├── constants/             # App constants
│   ├── decorators/            # @CurrentUser(), @Roles()
│   ├── filters/               # HttpExceptionFilter
│   ├── guards/                # JwtAuthGuard, RolesGuard
│   ├── interceptors/          # TransformInterceptor
│   ├── middlewares/           # Custom middlewares
│   ├── pipes/                 # Validation pipes
│   ├── response/              # SuccessResponse wrapper
│   └── utils/                 # (empty)
├── config/
│   └── configuration.ts       # Environment variable config
├── database/
│   └── prisma/                # PrismaModule (@Global), PrismaService
│       ├── prisma.module.ts
│       └── prisma.service.ts
├── integrations/              # Third-party service integrations — all empty (planned)
│   ├── email/  momo/  qr/  vnpay/
└── modules/
    ├── auth/                  # ✅ register, login, logout, refresh (cookie flow)
    ├── users/                 # ✅ get/update current user profile
    ├── movies/                # ✅ list with filters, detail by slug
    ├── genres/                # ✅ genre filter options
    ├── movie-formats/         # ✅ movie format filter options
    ├── age-ratings/           # ✅ age rating filter options
    ├── cinemas/               # ✅ list + detail
    ├── showtimes/             # ✅ list by movie/date, dates, detail
    ├── reviews/               # ✅ CRUD + filter options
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

## Tech Stack

- Framework: NestJS 11
- Database: PostgreSQL
- ORM: Prisma 7 (`prisma-client` provider)
- Auth: JWT (`@nestjs/jwt` + `passport` + `passport-jwt`)
- Password hashing: bcrypt
- Validation: `class-validator` + `class-transformer`
- Config: `@nestjs/config` (loads `.env.local`)
- API docs: `@nestjs/swagger`

## Environment Variables (.env.local)

```
PORT=8080
DATABASE_URL="YOUR-DATABASE-URL"
JWT_SECRET="your-secret-key"
JWT_EXPIRES_IN="7d"
REFRESH_TOKEN_SECRET="your-refresh-token-secret"
REFRESH_TOKEN_EXPIRES_IN="30d"
```

Convention: `.env.example` (committed, template) and `.env.local` (gitignored, actual values).

## Prisma

- Schema file: `prisma/schema.prisma`
- Prisma config: `prisma7.config.ts` (contains `datasource.url` + migrations path)
- Generator provider: `prisma-client` (NOT `prisma-client-js`)
- Generated client output: `src/generated/prisma`
- Data: seed scripts removed (2026-10-05) — data lives in the DB; full pg_dump (plain SQL) at `prisma/sql/backup.sql` — restore with `psql -f` ([`docs/demo-runbook.md`](docs/demo-runbook.md) §3); pgAdmin Query Tool cannot run it (`\restrict` meta-commands)

## Prisma 7 Gotchas

> Prisma 7 has breaking changes from Prisma 5/6. Keep these in mind.

1. **Driver adapter required** — `PrismaClient` cannot connect without an adapter. Always use:
   ```typescript
   import { PrismaClient } from '@prisma/client';
   import { PrismaPg } from '@prisma/adapter-pg';
   import { Pool } from 'pg';

   const pool = new Pool({ connectionString: process.env.DATABASE_URL });
   const adapter = new PrismaPg(pool);
   const prisma = new PrismaClient({ adapter });
   ```

2. **`npx` broken on Windows** — Use `pnpm exec` instead of `npx` in scripts and one-off commands.

3. **Generator provider** — Use `provider = "prisma-client"` (not `prisma-client-js`).

4. **`url` removed from schema** — Database URL is configured in `prisma7.config.ts` via `datasource.url`, not in `schema.prisma`.

## Key Conventions

- Global prefix: All API routes use `/api/v1/` prefix
- DTO validation: All request bodies validated with class-validator decorators
- Auth: access token returned by login/refresh and sent as `Authorization: Bearer <token>`; refresh token in httpOnly cookie `refreshToken` (secure, sameSite=strict), rotated on refresh, cleared on logout
- Roles: role field on User model — `USER` or `ADMIN`
- Module pattern: Each feature has `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/`
- Global PrismaModule: PrismaService available in all modules without importing

## Frontend Integration

- Frontend source: `../movie-ticket-booking-system-frontend/`
- Frontend `libs/api.ts` uses `BACKEND_URL ?? "http://localhost:8080"`
- Frontend is fully implemented — `libs/api.ts` (`apiFetch`) plus `features/*/api.ts` + `action.ts` server actions; treat frontend types as the source of truth for responses
- All API responses must match frontend TypeScript types in `features/*/types.ts`

## API Endpoints

> Authoritative HTTP surface: [`docs/api-contract.md`](docs/api-contract.md) — envelopes, auth modes, validation, per-endpoint request/response.
> **Maintenance rule:** adding or changing an endpoint → update `docs/api-contract.md` and the README endpoint table in the same commit.

### Implemented

| Module | Endpoints |
|--------|-----------|
| Auth | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` |
| User | `GET /api/v1/user`, `PATCH /api/v1/user` |
| Movies | `GET /api/v1/movies` (query: status, search, genres, rating, durationMin, durationMax, format, ageRating, releaseFrom, releaseTo, featured, page, limit), `GET /api/v1/movies/:slug` |
| Genres | `GET /api/v1/genres` |
| Formats | `GET /api/v1/formats` |
| Age Ratings | `GET /api/v1/age-ratings` |
| Cinemas | `GET /api/v1/cinemas`, `GET /api/v1/cinemas/:id` |
| Showtimes | `GET /api/v1/showtimes`, `GET /api/v1/showtimes/dates`, `GET /api/v1/showtimes/:id` |
| Reviews | `GET /api/v1/reviews`, `GET /api/v1/reviews/filters`, `POST /api/v1/reviews`, `PATCH /api/v1/reviews/:reviewId`, `DELETE /api/v1/reviews/:reviewId` |
| Seats | `GET /api/v1/seats?showtimeId=` (seat map; prices + maxSeats + holdTTL embedded — contract §4.1) |
| Seat holds | `PUT /api/v1/seat-holds`, `GET /api/v1/seat-holds?showtimeId=`, `DELETE /api/v1/seat-holds?showtimeId=` |
| Combo | `GET /api/v1/combos` |
| Food | `GET /api/v1/food-items`, `GET /api/v1/food-categories` |
| Bookings | `POST /api/v1/bookings`, `GET /api/v1/bookings/:id` (Bearer **or** refresh cookie) |
| Payments | `GET /api/v1/payment-methods`, `POST /api/v1/payments/:bookingId/pay` |

> `GET /formats` and `GET /age-ratings` return empty arrays — the `format`/`age_rating` lookup tables have no rows yet.

### Planned (not implemented yet)

| Module | Endpoints |
|--------|-----------|
| Tickets | `GET /api/v1/tickets/upcoming`, `GET /api/v1/tickets/past`, `GET /api/v1/tickets/:id` |
| Tickets Transfer | `POST /api/v1/tickets/:id/transfer`, `DELETE /api/v1/tickets/:id/transfer` |
| Tickets Modify | `GET /api/v1/tickets/:id/eligible-showtimes`, `PATCH /api/v1/tickets/:id/modify` |
| Tickets Cancel | `POST /api/v1/tickets/:id/cancel` |
| Check-in | `POST /api/v1/checkin` |
| Wishlist | `GET /api/v1/wishlist`, `POST /api/v1/wishlist/:movieId`, `DELETE /api/v1/wishlist/:movieId` |
| Notifications | `GET /api/v1/notifications` |

> **Booking-flow contract**: [`docs/booking-api-contract.md`](docs/booking-api-contract.md) is the authoritative spec for the implemented Seats / Seat holds / Combo / Food / Bookings / Payments modules — schema (`SeatReservation`, booking contact + `expiresAt`, `Payment.reason`), auth modes (Bearer **or** refresh cookie for `GET /bookings/:id`), concurrency/transaction design, error codes, and FE impact.

---

# Implementation Progress

## Step 1: DB Connection ✅ COMPLETED

- [x] Fix PrismaService to use `@prisma/client` + `PrismaPg` adapter
- [x] Create PostgreSQL database `movie_booking`
- [x] Fill `DATABASE_URL` in `.env.local`
- [x] Run `pnpm prisma migrate dev --name init` — 24 tables created
- [x] Verify with `pnpm prisma studio`

## Step 2: Database Data ✅ COMPLETED (seed removed)

> Seed scripts (`prisma/seed.ts`, `prisma/seeds/*.ts`, `migrations.seed` config, `db:seed` script) were **removed 2026-10-05** — do not recreate them; data is managed via SQL.

- **Backup**: `prisma/sql/backup.sql` — full pg_dump (schema + data, pg_dump 18.6, snapshot 2026-10-05)
- **Restore**: drop schema first (`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`), then `psql -U postgres -d <db> -f prisma\sql\backup.sql` — full steps + expected counts: [`docs/demo-runbook.md`](docs/demo-runbook.md) §3 (plain-SQL dump contains `\restrict` meta-commands, so pgAdmin Query Tool fails)
- **Demo data edits**: one-off SQL scripts live in `prisma/sql/` and are run manually in pgAdmin Query Tool

## Step 3: Code Modules — IN PROGRESS (9/17 module dirs implemented)

### Module Dependency Order

```
Common utilities (decorators, guards, filters)
  → Auth (1) → Movies (2) → Cinemas (3) → Showtimes (4)
                                                ↓
Bookings (8) ← Seats (5) ← Combo (6) ← Food (7)
     ↓
Payments (9) → Tickets (10) → Check-in (11)
                     ↓
              Reviews (12) ← Wishlist (13) ← Notifications (14)
```

### 3.1 Common Utilities ✅

```
src/common/
├── constants/                 # App constants
├── decorators/
│   ├── current-user.ts          # @CurrentUser() param decorator — extract user from JWT
│   └── roles.ts                 # @Roles('ADMIN') — role check decorator
├── guards/
│   ├── jwt-auth.guard.ts        # Global JWT validation
│   └── roles.guard.ts           # Check user role from @Roles metadata
├── filters/
│   └── http-exception.filter.ts # Uniform error response: { statusCode, message, error }
├── interceptors/
│   └── transform.interceptor.ts # Wrap response: { data: ... }
├── middlewares/                 # Custom middlewares
├── pipes/                       # Validation pipes
├── response/                    # SuccessResponse wrapper
└── utils/                       # (empty)
```

### 3.2 Auth Module ✅

```
src/modules/auth/
├── auth.module.ts               # ConfigModule, JwtModule.registerAsync, PassportModule
├── auth.controller.ts           # POST register, login, logout, refresh (httpOnly cookie)
├── auth.service.ts              # hashPassword, validateUser, register, login
├── dto/
│   ├── register.dto.ts          # email, password, name, phone
│   └── login.dto.ts             # email, password
├── guards/
│   ├── jwt-auth.guard.ts        # Extends AuthGuard('jwt')
│   └── roles.guard.ts           # Checks @Roles() metadata
├── strategies/
│   └── jwt.strategy.ts          # Extract + verify JWT from Bearer token
└── decorators/
    ├── current-user.ts          # @CurrentUser() — custom param decorator
    └── roles.ts                 # @Roles() — SetMetadata wrapper
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/auth/register` | No | Register — returns accessToken + user |
| POST | `/api/v1/auth/login` | No | Login — returns accessToken + user, sets httpOnly `refreshToken` cookie |
| POST | `/api/v1/auth/refresh` | No | Rotate refresh cookie → new accessToken + user |
| POST | `/api/v1/auth/logout` | No | Revoke refresh token, clear cookie |

### 3.3 Movies Module ✅

```
src/modules/movies/
├── movies.module.ts
├── movies.controller.ts         # GET / (filters incl. featured=true), GET /:slug
├── movies.service.ts            # getMovies (filterable), getMoviesBySlug (with genres + cast)
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/movies` | No | List movies (query: status, search, genres, rating, durationMin, durationMax, format, ageRating, releaseFrom, releaseTo, featured, page, limit) |
| GET | `/api/v1/movies/:slug` | No | Movie detail (includes genres, cast members) |
| GET | `/api/v1/genres` | No | List active genres (movie filter options) |
| GET | `/api/v1/formats` | No | List active showtime formats (movie filter options — empty until seeded) |
| GET | `/api/v1/age-ratings` | No | List active age ratings (movie filter options — empty until seeded) |

> **Known debt**: `format` and `age_rating` are standalone lookup tables — `showtime.format` and
> `movie.age_rating` are still plain strings. The FK migration + seed refactor is deliberately
> deferred to the admin CRUD phase (movies/showtimes currently have no write endpoints).
> Until then, validate values at the service layer when admin write routes are added.
> The two lookup tables also have **no seed data yet**, so `GET /formats` and `GET /age-ratings`
> return empty arrays.

### 3.4 Cinemas Module ✅

```
src/modules/cinemas/
├── cinemas.module.ts
├── cinemas.controller.ts        # GET /, GET /:id
├── cinemas.service.ts           # getAllCinemas (rooms + roomCount), getCinemaById
├── cinemas.repository.ts        # Prisma queries (getCinemas, getCinemaById)
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/cinemas` | No | List cinemas with rooms |
| GET | `/api/v1/cinemas/:id` | No | Cinema detail by ID (with rooms) |

### 3.5 Showtimes Module ✅

```
src/modules/showtimes/
├── showtimes.module.ts
├── showtimes.controller.ts      # GET /, GET /dates, GET /:id
├── showtimes.service.ts         # getShowtimes (grouped by cinema), getShowtimeDates, getShowtimeById
├── showtimes.repository.ts      # slug lookup, cinema filter, distinct dates
└── dto/
    ├── get-showtimes.dto.ts     # movieSlug, date, cinemaId?
    └── get-showtime-dates.dto.ts # movieSlug
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/showtimes` | No | Showtimes for a movie + date, grouped by cinema (query: movieSlug, date, cinemaId) |
| GET | `/api/v1/showtimes/dates` | No | Available showtime dates for a movie (query: movieSlug) |
| GET | `/api/v1/showtimes/:id` | No | Showtime detail by ID |

### 3.6 Seats Module ✅ IMPLEMENTED

```
src/modules/seats/
├── seats.module.ts
├── seats.controller.ts          # GET / (seat map for showtime)
├── seats.service.ts             # findByShowtime (rows → segments → cells, idle/occupied incl. own-hold exclusion)
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/seats` | No | Seat map for showtime (rows → segments → seats with idle/occupied status; `seatPrices`, `maxSeatsPerBooking`, `holdTtlSeconds` embedded — contract §4.1) |

### 3.7 Combo Module ✅ IMPLEMENTED

```
src/modules/combo/
├── combo.module.ts
├── combo.controller.ts          # GET /
├── combo.service.ts             # getAllCombos
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/combos` | No | List combos |

### 3.8 Food Module ✅ IMPLEMENTED

```
src/modules/food/
├── food.module.ts
├── food.controller.ts           # GET /items, GET /categories
├── food.service.ts              # getFoodItems, getFoodCategories
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/food-items` | No | List food items (query: category) |
| GET | `/api/v1/food-categories` | No | List food categories with labels |

### 3.9 Bookings Module ✅ IMPLEMENTED

```
src/modules/bookings/
├── bookings.module.ts
├── bookings.controller.ts       # POST /, GET /:id
├── bookings.service.ts          # createBooking, getBookingDetail, cleanupExpired
├── dto/
│   └── create-booking.dto.ts    # showtimeId, seatIds, combos?, foodItems?
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/bookings` | JWT | Create booking (showtimeId, seatIds, contact, combos?, foods?, paymentMethod) — single transaction, server pricing — contract §4.9 |
| GET | `/api/v1/bookings/:id` | JWT **or** refresh cookie | Booking detail (contract §4.11) |
| PUT / GET / DELETE | `/api/v1/seat-holds` | JWT | Soft seat hold upsert / read / release with TTL (contract §4.6–4.8) |

### 3.10 Payments Module ✅ IMPLEMENTED

```
src/modules/payments/
├── payments.module.ts
├── payments.controller.ts       # POST /:bookingId/pay
├── payments.service.ts          # processPayment (simulate), createPaymentRecord
├── dto/
│   └── pay.dto.ts               # method: 'vnpay' | 'momo'
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/payment-methods` | No | Static catalog (`vnpay`, `momo`) — contract §4.5 |
| POST | `/api/v1/payments/:bookingId/pay` | JWT | Process payment (server simulation, contract §4.10) |

### 3.11 Tickets Module ⬜ PLANNED (dir empty)

```
src/modules/tickets/
├── tickets.module.ts
├── tickets.controller.ts        # GET /upcoming, GET /past, GET /:id, etc.
├── tickets.service.ts           # getUpcomingTickets, getPastTickets, getTicketById, generateQrToken
├── dto/
│   ├── transfer.dto.ts          # recipient, seats, transferSnacks
│   ├── modify.dto.ts            # modificationType, newShowtime?, newSeats?
│   └── cancel.dto.ts            # (empty — just confirmation)
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/tickets/upcoming` | JWT | Upcoming tickets for current user |
| GET | `/api/v1/tickets/past` | JWT | Past tickets for current user |
| GET | `/api/v1/tickets/:id` | JWT | Ticket detail + qrToken |
| POST | `/api/v1/tickets/:id/transfer` | JWT | Create ticket transfer |
| DELETE | `/api/v1/tickets/:id/transfer` | JWT | Cancel pending transfer |
| GET | `/api/v1/tickets/:id/eligible-showtimes` | JWT | Showtimes available for modification |
| PATCH | `/api/v1/tickets/:id/modify` | JWT | Modify showtime and/or seats |
| POST | `/api/v1/tickets/:id/cancel` | JWT | Cancel ticket + initiate refund |

### 3.12 Check-in Module ⬜ PLANNED (not created)

```
src/modules/checkin/
├── checkin.module.ts
├── checkin.controller.ts        # POST /
├── checkin.service.ts           # verifyToken (JWT), markBookingUsed
├── dto/
│   └── checkin.dto.ts           # { token: string }
```

**QR Token Design:**
- JWT payload: `{ sub: bookingId, iat, exp }`
- `exp` = showtime end time (date + endTime)
- Secret: `JWT_SECRET` from env
- Frontend renders QR: `https://primseat.com/checkin?token={jwt}`

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/checkin` | No | Scanner sends token → verify → mark booking as "used" → return ticket info |

**Error Cases:**
| Case | Status | Message |
|------|--------|---------|
| Token expired | 401 | QR code has expired |
| Token invalid | 401 | Invalid QR code |
| Booking not found | 404 | Booking not found |
| Already checked in | 409 | Ticket already checked in |
| Booking cancelled | 403 | Ticket is no longer valid |

### 3.13 Reviews Module ✅

```
src/modules/reviews/
├── reviews.module.ts
├── reviews.controller.ts        # GET /, GET /filters, POST /, PATCH /:reviewId, DELETE /:reviewId
├── reviews.service.ts           # CRUD + filters + rating summary
├── reviews.repository.ts        # Prisma queries (countByMovie, getRatingSummary, ...)
└── dto/
    ├── get-reviews.dto.ts       # movieSlug, sort, pagination
    ├── create-review.dto.ts     # movieSlug, rating, comment
    └── update-review.dto.ts     # rating?, comment?
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/reviews` | No | Paginated reviews for a movie + rating summary (query: movieSlug, sort, pagination) |
| GET | `/api/v1/reviews/filters` | No | List review filter options (recent, highest, lowest) |
| POST | `/api/v1/reviews` | JWT | Create review (movieSlug, rating, comment) |
| PATCH | `/api/v1/reviews/:reviewId` | JWT | Update own review |
| DELETE | `/api/v1/reviews/:reviewId` | JWT | Delete own review |

### 3.14 Wishlist Module ⬜ PLANNED (not created)

```
src/modules/wishlist/
├── wishlist.module.ts
├── wishlist.controller.ts       # GET /, POST /:movieId, DELETE /:movieId
├── wishlist.service.ts          # findUserWishlist, add, remove
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/wishlist` | JWT | Get current user's wishlist (movie IDs[]) |
| POST | `/api/v1/wishlist/:movieId` | JWT | Add movie to wishlist |
| DELETE | `/api/v1/wishlist/:movieId` | JWT | Remove movie from wishlist |

### 3.15 Notifications Module ⬜ PLANNED (dir empty)

```
src/modules/notifications/
├── notifications.module.ts
├── notifications.controller.ts  # GET /
├── notifications.service.ts     # findByUser
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/notifications` | JWT | List notifications for current user |

### 3.16 Users Module ✅

```
src/modules/users/
├── users.module.ts
├── users.controller.ts          # GET /, PATCH / (JwtAuthGuard, prefix "user")
├── users.service.ts             # getUserById, updateUserById
└── dto/
    └── update-user.dto.ts
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/user` | JWT | Get current user profile |
| PATCH | `/api/v1/user` | JWT | Update current user profile |

## Step 4: Production Readiness — PENDING

> **Audit: 2026-10-02, re-checked 2026-10-06** — ticks reflect actual code state (17/56).
> Tags: `[now]` = do now, low effort · `[blocked]` = waiting on modules not yet written · `[before deploy]` = before deploy/demo · `[prod only]` = real production only

### Level 1 — Foundation

- [x] NestJS modular architecture
- [ ] TypeScript strict — *missing `"strict": true`; `noImplicitAny: false` and `strictBindCallApply: false` are explicitly disabled* `[now]`
- [x] pnpm
- [ ] Environment configuration — *`@nestjs/config` + `.env.example` present; env not validated (Joi/zod); `DATABASE_URL` read directly from `process.env` in PrismaService* `[now]`
- [x] Prisma
- [x] PostgreSQL
- [x] DTO validation — *global `ValidationPipe({ whitelist, transform })`*
- [x] Global exception handling — *`HttpExceptionFilter` only catches `HttpException`; Prisma errors (P2002/P2025) unmapped, 5xx never logged*
- [x] Swagger
- [x] ESLint
- [x] Prettier

### Level 2 — Security

- [x] Authentication — *JWT access + refresh rotation (DB table, revoked flag, daily cleanup cron)*
- [ ] Authorization — *guards applied per route, no global `APP_GUARD` → new routes are easy to leave open* `[now]`
- [ ] RBAC — *`role` is already in the JWT payload but no `@Roles()`/RolesGuard check exists* `[now]`
- [x] Resource ownership — *reviews enforced via `getOwnedReview()`, users self-only via `@CurrentUser()`, bookings ownership enforced (foreign id → 404); tickets ownership `[blocked]`*
- [x] Password hashing — *bcrypt, 10 rounds*
- [x] JWT security — *secret/expiry from env, httpOnly+secure+sameSite cookie, rotation + revoke; refresh token still stored plaintext in DB*
- [ ] CORS — *hardcoded `['http://localhost:3000']` in `main.ts` → blocks any real deploy* `[now]`
- [ ] Helmet — *not installed* `[now]`
- [ ] Rate limiting — *login/register/refresh have no throttler* `[now]`
- [ ] Input validation — *missing `forbidNonWhitelisted` → unknown fields silently stripped instead of returning 400* `[now]`
- [ ] Secret management — *demo creds `admin@primseat.com`/`password123` live in DB + `prisma/sql/backup.sql`; `REFRESH_TOKEN_SECRET` is dead config* `[now]`
- [ ] Swagger env-gate — *`/docs` enabled in every environment; must be disabled or protected in production* `[now]`
- [ ] Real payment gateway — *`POST /payments/:bookingId/pay` is a 50/50 simulation; production needs VNPay/Momo redirect + callback + signature verification + an append-only payment-attempt log (the current `Payment` row is overwritten on retry)* `[blocked]`
- [ ] Auth completeness — *no forgot-password / change-password endpoints (`PATCH /user` covers fullname/phone/dob only); a forgotten password means a permanently locked account* `[now]`
- [ ] Admin bootstrap — *register only creates `USER` (`role` defaults to `"USER"`, no API path to `ADMIN`); seeds are removed, so a fresh prod DB has no admin and no content-management path — decide: admin CRUD phase or a documented SQL bootstrap* `[now]`
- [ ] Refresh-token reuse detection — *rotation + revoked-check exist, but presenting an already-revoked token only throws instead of revoking the token family/session* `[now]`
- [ ] Trust proxy — *`app.set('trust proxy')` is missing; behind Nginx/Docker the client IP is the proxy's (breaks throttling/logging) and secure cookies depend on it* `[before deploy]`
- [ ] HTTPS required in production — *refresh cookie is hardcoded `secure: true` + `sameSite: strict`; login breaks over plain HTTP (browsers exempt localhost, not prod)* `[before deploy]`

### Level 3 — Reliability

- [x] Database transactions — *interactive `$transaction` in booking create + seat holds; batch `$transaction([...])` in the cleanup cron (booking flow)*
- [x] Unique constraints — *email, slug, seat, payment, review, refresh token — comprehensive*
- [x] Concurrency control — *`SeatReservation` with `@@unique([showtimeId, seatId])` is the live-availability arbiter; `BookingSeat` stays history with no extra unique. Race on insert → P2002 → 409 `SEAT_TAKEN` — see `docs/booking-api-contract.md` §3/§5*
- [ ] Idempotency — *momo/vnpay webhooks + booking creation when the client retries* `[blocked]`
- [ ] Payment webhook verification — *`src/integrations/*` still empty* `[blocked]`
- [ ] Retry strategy — `[blocked]`
- [x] Background jobs — *`ScheduleModule` enabled; refresh token purge (daily) + booking cleanup cron (every minute: stale holds, expired pending bookings)*
- [ ] Graceful shutdown — *`$disconnect` exists but `app.enableShutdownHooks()` is missing → pg pool leaks on SIGTERM* `[now]`
- [ ] Health checks — *no endpoint* `[before deploy]`
- [ ] Hot-path indexes — *verified: `seat_reservation` and `refresh_token` are indexed, but `showtime(movieId,date)`, `review(movieId)` and `booking(userId)` have no `@@index` → seq scans on the busiest reads* `[now]`
- [ ] Request timeout + body limit — *neither is set explicitly; Express defaults apply silently — configure both* `[now]`
- [ ] Money-type convention — *booking/seat/combo responses `Number()` every Prisma `Decimal` today (verified); keep the rule — every new money field must convert before leaving the service, otherwise JSON carries strings* `[now]`

### Level 4 — Operations

- [ ] Structured logging — *no Logger anywhere in the app; the filter does not log 5xx either; when added, redact password/token/cookie fields* `[now]`
- [ ] Request ID `[before deploy]`
- [ ] Metrics `[prod only]`
- [ ] Tracing `[prod only]`
- [ ] Docker — *no Dockerfile/compose* `[before deploy]`
- [ ] CI/CD — *no workflow* `[before deploy]`
- [ ] Database backup — *include a restore drill: an untested backup is not a backup* `[before deploy]`
- [ ] Migration strategy — *5 migrations committed; deploys must use `migrate deploy` — add a `db:deploy` script (`db:migrate` still runs `migrate dev`)* `[before deploy]`
- [ ] Monitoring `[prod only]`
- [ ] Alerting `[prod only]`
- [ ] Staging environment + deploy runbook — *`docs/demo-runbook.md` covers local demo only; production needs a staging env, deploy steps (`migrate deploy`, env, HTTPS) and a rollback procedure (backup restore)* `[before deploy]`
- [ ] Dependency audit in CI — *run `pnpm audit` on every build; no bot configured* `[before deploy]`

### Tests

- [ ] Unit tests — *0 `*.spec.ts` files; `pnpm test` fails ("no tests found")* `[now]`
- [ ] E2E tests — *`test/app.e2e-spec.ts` is still the Hello World template* `[before deploy]`
- [ ] Tests pass in CI `[before deploy]`
