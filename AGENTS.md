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
- Validation: class-validator + class-transformer with `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` — unknown fields are a 400
- CORS: enabled (for frontend dev server)

## Project Structure

```
src/
├── main.ts                    # Bootstrap: prefix, CORS, helmet, body limit, guards/filters, Swagger, log levels
├── app.module.ts              # Root module — throttler, global guards, Prisma, Redis, domain modules
├── common/
│   ├── cache/                 # CacheModule + CacheInvalidationService (delete-by-prefix)
│   ├── constants/             # App constants (booking TTLs, error codes, payment methods)
│   ├── decorators/            # @CurrentUser(), @Roles(), @Public(), @Cache(ttl, prefix)
│   ├── dto/                   # Shared query DTOs (LangQueryDto)
│   ├── filters/               # HttpExceptionFilter, PrismaExceptionFilter, UnknownExceptionFilter
│   ├── guards/                # GlobalAuthGuard, JwtAuthGuard, ReadAuthGuard, OptionalReadAuthGuard, RolesGuard
│   ├── interceptors/          # TransformInterceptor, CacheInterceptor
│   ├── middlewares/           # RequestIdMiddleware, AccessLogMiddleware
│   ├── pipes/                 # Validation pipes
│   ├── response/              # SuccessResponse wrapper, AppException
│   └── utils/                 # duration, format-time, showtime-time, locale, seat-label, token-hash (+ specs)
├── config/
│   └── env.validation.ts      # zod schema — boot fails fast on an invalid env
├── database/
│   └── prisma/                # PrismaModule (@Global), PrismaService
│       ├── prisma.module.ts
│       └── prisma.service.ts
├── generated/
│   └── prisma/                # Prisma client (generated, committed)
├── integrations/
│   ├── redis/                 # ✅ RedisService + RedisModule — seat holds + response cache
│   └── email/  momo/  qr/  vnpay/   # planned (empty)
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
    ├── bookings/              # ✅ create + detail + expiry cron
    ├── combo/                 # ✅ list
    ├── food/                  # ✅ items + categories
    ├── payments/              # ✅ methods catalog + simulated pay
    ├── seats/                 # ✅ seat map + seat holds
    ├── health/                # ✅ GET /health (Terminus: database + redis)
    ├── notifications/         # ✅ inbox REST + Socket.IO gateway (push-only)
    ├── cast/                  # ⬜ planned (empty)
    ├── refunds/               # ⬜ planned (empty)
    └── tickets/               # IMPLEMENTED: tickets.controller/service/repository + DTOs
```

> `cast/` and `refunds/` are empty placeholders. `tickets/` and `notifications/` are IMPLEMENTED (controller + service + repository + DTOs, registered in `app.module.ts`; `notifications/` additionally hosts the push-only `NotificationsGateway`, served by a `RedisIoAdapter` installed in `main.ts`). In `integrations/`, only `redis/` is implemented - `email/`, `momo/`, `qr/` and `vnpay/` are planned.

## Tech Stack

- Framework: NestJS 11
- Database: PostgreSQL 18 (`postgres:18-alpine` container from `docker-compose.dev.yml` (host ports 9000 PG / 9001 Redis so native services can stay on, volumes `pg-data`/`redis-data`); prod = `docker-compose.prod.yml` (api + nginx, no published DB ports) the native Windows PG service stays off — container binds `127.0.0.1:5432`, so dev `DATABASE_URL` uses `localhost:9000`)
- ORM: Prisma 7 (`prisma-client` provider)
- Cache / holds store: Redis 7 (`ioredis`) via `RedisService` — local instance from `docker-compose.dev.yml`
- Health: `@nestjs/terminus` 12 (`GET /health` → `database` + `redis`)
- Auth: JWT (`@nestjs/jwt` + `passport` + `passport-jwt`)
- Password hashing: bcrypt
- Validation: `class-validator` + `class-transformer`
- Config: `@nestjs/config` (loads `.env.local`, validated by zod in `env.validation.ts`)
- API docs: `@nestjs/swagger`

## Environment Variables (.env.local)

```
PORT=8080
DATABASE_URL="YOUR-DATABASE-URL"
JWT_SECRET="your-secret-key"
JWT_EXPIRES_IN="7d"
REFRESH_TOKEN_SECRET="your-refresh-token-secret"
REFRESH_TOKEN_EXPIRES_IN="30d"
CORS_ORIGINS="http://localhost:3000"
TRUST_PROXY="false"
COOKIE_SECURE="true"
ENABLE_SWAGGER="true"
DB_POOL_MAX=10
REDIS_HOST=localhost
REDIS_PORT=9001
REDIS_PASSWORD=
REDIS_DB=0
```

Convention: `.env.example` (committed, template) and `.env.local` (gitignored, actual values). Postgres container credentials live in `.env.local` (gitignored, filled in by hand — placeholders only in `.env.example`) and must match the user/database in `DATABASE_URL`; compose fails fast when they are missing. Never commit real secrets. Every variable is validated at boot by `env.validation.ts` — a missing/invalid one fails startup instead of surfacing later.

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
- Auth: access token returned by login/refresh and sent as `Authorization: Bearer <token>`; refresh token in httpOnly cookie `refreshToken` (secure + env-driven sameSite: `strict` same-site dev, `none` for cross-site prod), rotated on refresh, cleared on logout
- Roles: role field on User model — `USER` or `ADMIN`
- Layering: `controller → service → repository → prisma`. Services never inject `PrismaService` directly; **every domain module owns a `<domain>.repository.ts`**. Documented exceptions: `health`, `database/prisma`, `common/guards`
- Transactions: the **service owns the transaction boundary** — it calls `<domain>Repository.withTransaction(fn)` (a thin wrapper over `prisma.$transaction`) and threads the `tx` client into repository methods (`client: Prisma.TransactionClient | PrismaService = this.prisma`); repositories never open a transaction on their own except through that helper
- Module file layout: request DTOs in `dto/`; zod response schemas in `schemas/`; aggregate/derived mappers in `mappers/` (**always** a `mappers/` folder when the module has any mapper); services in `services/` **only when >1 service** (otherwise at module root); `*.repository.ts`, `*.module.ts`, `*.controller.ts` at module root. Specs stay **co-located** with the file under test (no separate `/spec` folder)
- Controller placement: controllers live at the **module root** — a module with several controllers (e.g. `seats` → `seats.controller` + `seat-holds.controller`, `payments` → `payments.controller` + `payment-methods.controller`) keeps them all at the root, never in a `controllers/` folder
- Enums: closed vocabularies are **native PostgreSQL enums** declared in `prisma/schema.prisma`; import the generated values from `src/generated/prisma/client` (e.g. `import { MovieStatus } from 'src/generated/prisma/client'`). Member names equal the wire/DB strings, so no hand-maintained unions or boundary translation. Open catalogs (`Notification.type`, `FoodItem.category`) stay plain strings
- Response shaping: flat Prisma rows parse through a zod `*.response.schema.ts` in `<domain>/schemas/` (`.parse`, never hand literals in services); aggregate/derived shapes (booking/ticket detail, seat map, grouped lists) stay pure functions in `<domain>/mappers/*.mapper.ts`
- Localization: catalog reads take `?lang=en|vn` (`LangQueryDto`, default `en`, unknown → 400); translatable content in nullable `*_vi` columns with `pickLocaleText` fallback (`requested → other → canonical`); codes/enums/titles stay canonical — see `docs/api-contract.md` §0. The `genres` filter on `GET /movies` matches `name` OR `nameVi` so VN filter labels work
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
| Reviews | `GET /api/v1/reviews`, `GET /api/v1/reviews/filters`, `GET /api/v1/reviews/me` (Bearer **or** refresh cookie), `POST /api/v1/reviews`, `PATCH /api/v1/reviews/:reviewId`, `DELETE /api/v1/reviews/:reviewId` |
| Seats | `GET /api/v1/seats?showtimeId=` (seat map; prices + maxSeats + holdTTL embedded — contract §4.1) |
| Seat holds | `PUT /api/v1/seat-holds`, `GET /api/v1/seat-holds?showtimeId=`, `DELETE /api/v1/seat-holds?showtimeId=` |
| Combo | `GET /api/v1/combos` |
| Food | `GET /api/v1/food-items`, `GET /api/v1/food-categories` |
| Bookings | `POST /api/v1/bookings`, `GET /api/v1/bookings/:id` (Bearer **or** refresh cookie) |
| Payments | `GET /api/v1/payment-methods`, `POST /api/v1/payments/:bookingId/pay` |
| Tickets | `GET /api/v1/tickets/upcoming`, `GET /api/v1/tickets/past`, `GET /api/v1/tickets/:id`, `GET /api/v1/tickets/:id/modify/eligible-showtimes` (all Bearer **or** refresh cookie) |
| Tickets Transfer | `POST /api/v1/tickets/:id/transfer`, `DELETE /api/v1/tickets/:id/transfer`, `POST /api/v1/tickets/transfers/:transferId/accept`, `POST /api/v1/tickets/transfers/:transferId/decline` |
| Tickets Modify | `PATCH /api/v1/tickets/:id/modify` |
| Tickets Cancel | `POST /api/v1/tickets/:id/cancel` |
| Tickets Check-in | `POST /api/v1/tickets/check-in` (Bearer JWT + `@Roles('ADMIN')`) |
| Wishlist | `GET /api/v1/wishlist`, `POST /api/v1/wishlist/:movieId`, `DELETE /api/v1/wishlist/:movieId` (all Bearer **or** refresh cookie) |
| Notifications | `GET /api/v1/notifications`, `PATCH /api/v1/notifications/read-all`, `PATCH /api/v1/notifications/:id/read` (all Bearer **or** refresh cookie) + realtime `notification:new` over `/socket.io` |
| Health | `GET /api/v1/health` (public Terminus probe: `database` + `redis`) |

### Planned (not implemented yet)

| Module | Endpoints |
|--------|-----------|
| _none — the last planned module (check-in) now lives in `tickets/`_ | — |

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

## Step 3: Code Modules — IN PROGRESS (19/19 module dirs implemented; check-in lives inside `tickets/`)

### Module Dependency Order

```
Common utilities (decorators, guards, filters)
  → Auth (1) → Movies (2) → Cinemas (3) → Showtimes (4)
                                                ↓
Bookings (8) ← Seats (5) ← Combo (6) ← Food (7)
     ↓
Payments (9) → Tickets (10) → Check-in (11, inside `tickets/`)
                     ↓
              Reviews (12) ← Wishlist (13) ← Notifications (14)
```

### 3.1 Common Utilities ✅

```
src/common/
├── cache/                     # CacheModule, CacheInvalidationService
├── constants/                 # App constants
├── decorators/
│   ├── current-user.ts          # @CurrentUser() param decorator — extract user from JWT
│   ├── roles.decorator.ts       # @Roles('ADMIN') — role check decorator
│   ├── public.ts                # @Public() — opt a route out of the global auth guard
│   └── cache.decorator.ts       # @Cache(ttl, prefix) — marks a route as cacheable
├── dto/
│   └── lang-query.dto.ts        # ?lang=en|vn (default en, unknown → 400)
├── filters/
│   ├── http-exception.filter.ts # Uniform error envelope + status → code map (validation detail surfaced from response.message, arrays joined)
│   ├── prisma-exception.filter.ts # P2002 → 409, P2025 → 404
│   └── unknown-exception.filter.ts # Catch-all 500 + logging
├── guards/
│   ├── global-auth.guard.ts     # Deny-by-default JWT validation (APP_GUARD)
│   ├── jwt-auth.guard.ts        # Bearer JWT only
│   ├── read-auth.guard.ts       # Bearer OR refreshToken cookie
│   ├── optional-read-auth.guard.ts # Bearer/cookie, no failure if absent
│   └── roles.guard.ts           # Checks @Roles() metadata (APP_GUARD)
├── interceptors/
│   ├── transform.interceptor.ts # Wrap response: { data: ... }
│   └── cache.interceptor.ts     # Read-through response cache for @Cache routes
├── middlewares/
│   ├── request-id.middleware.ts  # Correlation id on every request
│   └── access-log.middleware.ts  # One line per request (registered first in main.ts)
├── pipes/                       # Validation pipes
├── response/                    # SuccessResponse wrapper, AppException
└── utils/                       # duration, format-time, showtime-time, locale, seat-label, token-hash
```

### 3.2 Auth Module ✅

```
src/modules/auth/
├── auth.module.ts               # ConfigModule, JwtModule.registerAsync, PassportModule
├── auth.controller.ts           # POST register, login, logout, refresh (httpOnly cookie)
├── auth.service.ts              # register, login, logout, rotateRefreshToken (refresh rotation + reuse detection)
├── auth.repository.ts           # Prisma queries (user, refreshToken)
├── dto/
│   ├── register.dto.ts          # email, password, name, phone
│   └── login.dto.ts             # email, password
└── strategies/
    └── jwt.strategy.ts          # Extract + verify JWT from Bearer token (via AuthRepository)
```

> The auth response `{ accessToken, refreshToken, user }` is assembled in `auth.service.ts`; the `user` part is shaped by `users/schemas/user.response.schema.ts` (no module-local response schema).

> Guards (`GlobalAuthGuard`, `ReadAuthGuard`, `RolesGuard`) and param decorators (`@CurrentUser`, `@Roles`, `@Public`) are **not** module-local — they live in `src/common/guards` and `src/common/decorators`.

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
├── movies.service.ts            # getMoviesByFilter (filterable), getMovieBySlug (with genres + cast)
├── movies.repository.ts         # Prisma queries (movies + filters)
├── dto/
│   └── get-movies.dto.ts        # filters + pagination (status uses the MovieStatus enum)
└── mappers/
    └── movies.mapper.ts         # movie row → response shape (+ spec)
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/movies` | No | List movies (query: status, search, genres, rating, durationMin, durationMax, format, ageRating, releaseFrom, releaseTo, featured, page, limit) |
| GET | `/api/v1/movies/:slug` | No | Movie detail (includes genres, cast members) |
| GET | `/api/v1/genres` | No | List active genres (movie filter options) |
| GET | `/api/v1/formats` | No | List active showtime formats (movie filter options) |
| GET | `/api/v1/age-ratings` | No | List active age ratings (movie filter options) |

> `showtime.format_id` and `movie.age_rating_id` are real FKs into `format` / `age_rating`
> (`onDelete: Restrict`); both lookups are seeded (`2D`/`IMAX`/`4DX`, `P`/`PG-13`/`R`/`NC-17`).
> `GET /movies` still **filters by name** (`?format=IMAX&ageRating=PG-13`) — the repository
> resolves the name through the relation, so the API contract is unchanged.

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
├── showtimes.service.ts         # getShowtimesGroupedByCinema, getAvailableDatesByMovieSlug, getShowtimeById
├── showtimes.repository.ts      # slug lookup, cinema filter, distinct dates
├── dto/
│   ├── get-showtimes.dto.ts     # movieSlug, date, cinemaId?
│   └── get-showtime-dates.dto.ts # movieSlug
├── schemas/
│   └── showtime.response.schema.ts
└── mappers/
    └── showtimes.mapper.ts      # showtime row → grouped response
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
├── seat-holds.controller.ts     # PUT / GET / DELETE /seat-holds
├── seats.repository.ts          # Prisma queries (room seats, configs, seat types, reservations)
├── keyed-mutex.ts               # Per-key async mutex (SeatHoldsService only)
├── keyed-mutex.spec.ts
├── services/
│   ├── seats.service.ts         # findByShowtime (rows → segments → cells, own-hold exclusion)
│   └── seat-holds.service.ts    # Redis-backed soft hold (SET NX + KeyedMutex, 600 s TTL)
└── dto/
    ├── get-seat-map.dto.ts      # showtimeId
    └── seat-holds.dto.ts        # showtimeId, seatIds
```

> Seat **holds** live in Redis (`seat:{showtimeId}:{seatId}` → `userId`, TTL 600 s) — see [`docs/booking-api-contract.md`](docs/booking-api-contract.md) §3.2. Redis down ⇒ every `/seat-holds*` call fails fast with 503 `SERVICE_UNAVAILABLE` (no DB fallback); the seat **map** (`GET /seats`) degrades gracefully.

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
├── combo.repository.ts          # Prisma queries
└── schemas/
    └── combo.response.schema.ts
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
├── food.service.ts              # getAllFoodItems, getAllFoodCategories
├── food.repository.ts           # Prisma queries
├── dto/
│   └── get-food-items.dto.ts    # category, lang
└── schemas/
    └── food.response.schema.ts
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
├── bookings.service.ts          # createBooking, getBookingDetail, expireOverduePendingBookings
├── bookings.repository.ts       # Prisma queries (booking tx + expiry sweep)
├── dto/
│   └── create-booking.dto.ts    # showtimeId, seatIds, contact, combos?, foods?
└── mappers/
    └── booking-detail.mapper.ts # aggregate booking detail (+ BOOKING_DETAIL_INCLUDE, spec)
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
├── payment-methods.controller.ts # GET /payment-methods
├── payments.service.ts          # payBooking (simulate), recordPaymentAttempt
├── payments.repository.ts       # Prisma queries (booking + payment rows)
└── dto/
    └── pay.dto.ts               # method: 'vnpay' | 'momo'
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/payment-methods` | No | Static catalog (`vnpay`, `momo`) — contract §4.5 |
| POST | `/api/v1/payments/:bookingId/pay` | JWT | Process payment (server simulation, contract §4.10) |

### 3.11 Tickets Module ✅ IMPLEMENTED

```
src/modules/tickets/
├── tickets.module.ts
├── tickets.controller.ts          # upcoming/past/detail/transfer/modify/cancel
├── checkin.controller.ts          # gate: POST /tickets/check-in (ADMIN only)
├── tickets.repository.ts          # Prisma queries + withTransaction for transfer/modify/refund writes
├── ticket-mutation-window.ts      # modification eligibility window
├── dto/
│   ├── create-transfer.dto.ts
│   ├── modify-ticket.dto.ts
│   ├── checkin.dto.ts             # { payload } — raw QR content
│   └── get-tickets.dto.ts         # page/limit (+ lang for uniformity)
├── schemas/
│   ├── transfer.response.schema.ts
│   ├── checkin.response.schema.ts
│   └── eligible-showtime.response.schema.ts
├── mappers/
│   ├── ticket.mapper.ts           # row → response shaping
│   └── checkin.mapper.ts          # gate row → staff-facing response
└── services/
    ├── tickets.service.ts         # listing + detail + ownership (owner-or-404) + expiry cron
    ├── ticket-qr.service.ts       # QR payload sign/verify
    ├── ticket-checkin.service.ts  # gate decisions + race-safe active → used write
    ├── ticket-transfer.service.ts # create/cancel/accept/decline transfers
    ├── ticket-modify.service.ts   # showtime/seat modification
    └── ticket-refund.service.ts   # cancel + refund path
```

All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie — not JWT-only). Ownership enforced owner-or-404 on every path. Ticket detail is the one exception to owner-only: the recipient of the ticket's open transfer may also read it (`viewerRole: "owner" | "recipient"`), because they need movie/seats/price to decide. The QR credential is issued only for a usable ticket (owner + `active` + not revoked): a pending recipient never gets it, and neither does a used/expired/refunded ticket or one whose QR an open transfer revoked (`qrToken: null`, no `qrCode`) — no dead QR is ever rendered. The owner view embeds `pendingTransfer` ({recipient, seatIds, transferSnacks}), the recipient view embeds `incomingTransfer` ({sender, seatIds, transferSnacks}). List rows (`/upcoming`, `/past`) embed a single `pendingTransfer: {id, recipientName} | null` badge so a card can show a transfer-in-flight pill without a second request.

One open transfer per ticket is enforced **in the database** (partial unique index `ticket_transfer_one_pending_per_ticket`, raw SQL — see [`database.md`](database.md) §6): the service pre-checks, and a lost race surfaces as `P2002` → mapped back to the same 409 `CONFLICT` ("This ticket already has a pending transfer").

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/tickets/upcoming` | Bearer/cookie | Upcoming tickets for current user |
| GET | `/api/v1/tickets/past` | Bearer/cookie | Past tickets for current user |
| GET | `/api/v1/tickets/:id` | Bearer/cookie | Ticket detail + QR (owner **or** pending transfer recipient) |
| GET | `/api/v1/tickets/:id/modify/eligible-showtimes` | Bearer/cookie | Showtimes available for modification |
| POST | `/api/v1/tickets/:id/transfer` | Bearer/cookie | Create ticket transfer |
| DELETE | `/api/v1/tickets/:id/transfer` | Bearer/cookie | Cancel pending transfer |
| POST | `/api/v1/tickets/transfers/:transferId/accept` | Bearer/cookie | Recipient accepts transfer |
| POST | `/api/v1/tickets/transfers/:transferId/decline` | Bearer/cookie | Recipient declines transfer |
| PATCH | `/api/v1/tickets/:id/modify` | Bearer/cookie | Modify showtime and/or seats |
| POST | `/api/v1/tickets/:id/cancel` | Bearer/cookie | Cancel ticket + initiate refund |
| POST | `/api/v1/tickets/check-in` | Bearer JWT (**ADMIN**) | Gate scan: verify the QR payload, mark the ticket `used` |

**Status lifecycle:** `active → used` (check-in, only while `start ≤ now ≤ end`), `active → expired` (minute cron sweep after the showtime end), `active → refunded` (cancel/refund). `expired` is **persisted**, never derived by clients. `cancelled` still exists in the enum but no code path writes it (refunds use `refunded`) — do not rely on it.

### 3.12 Check-in ⊆ Tickets Module ✅ IMPLEMENTED

Check-in lives inside `tickets/` (no separate `checkin/` module dir) because it reads and writes the ticket entitlement the module already owns.

```
src/modules/tickets/
├── checkin.controller.ts          # @Controller('tickets') + @Post('check-in') + @Roles('ADMIN')
├── dto/checkin.dto.ts             # { payload: string } — opaque `ticketId.qrToken.signature`
├── services/ticket-checkin.service.ts
├── mappers/checkin.mapper.ts      # CHECKIN_INCLUDE + toCheckinResult
└── schemas/checkin.response.schema.ts
```

**QR payload design** (already used by the FE `QRCode`): `ticketId.qrToken.signature`, HMAC-SHA256 with `TICKET_QR_SECRET` — signed/verified by `TicketQrService` (`signQrPayload` / `verifyQrScanPayload`), not a JWT.

**Decision order** (`TicketCheckinService.checkIn`):
1. Verify the signature (`INVALID_QR` 400 on failure)
2. Load the ticket (`404` when unknown) and timing-safe-compare the stored `qrToken`
3. Booking must be `paid` (`INVALID_STATE` 409)
4. Ticket must be `active` and not revoked → else `TICKET_ALREADY_USED` / `TICKET_EXPIRED` / `TICKET_NOT_ACTIVE` (409)
5. `now` must satisfy `showtimeStart ≤ now ≤ showtimeEnd` → `CHECKIN_NOT_OPEN` (before) / `TICKET_EXPIRED` (after, even before the sweep catches it)
6. Single conditional write: `updateMany({ where: { id, status: 'active', revokedAt: null } })` → `count === 0` means another scanner (or the sweep) won the race; re-read and report the real status

**Expiry sweep:** `TicketsService.expireOverdueTickets` (`@Cron(EVERY_MINUTE)`) flips `active → expired` once `showtimeEnd` passed. The same pass closes every transfer still open on those tickets (`pending → cancelled`) inside **one** transaction, so an expired ticket never keeps a live transfer. Check-in has its own window guard, so the ≤1 minute sweep lag never lets a late scan through; classic cancel/refund/modify are unaffected because their mutation window closes 1 hour before the start.

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/tickets/check-in` | Bearer JWT + `@Roles('ADMIN')` | Scanner posts the raw QR payload → verify → `active → used` → staff response |

**Error Cases:**
| Case | Status | Code |
|------|--------|------|
| Bad/forged signature | 400 | `INVALID_QR` |
| Unknown ticket | 404 | `NOT_FOUND` |
| Booking not paid | 409 | `INVALID_STATE` |
| Already used | 409 | `TICKET_ALREADY_USED` |
| Showtime ended (or already expired) | 409 | `TICKET_EXPIRED` |
| Before showtime start | 409 | `CHECKIN_NOT_OPEN` |
| Refunded / cancelled / revoked | 409 | `TICKET_NOT_ACTIVE` |

### 3.13 Reviews Module ✅

```
src/modules/reviews/
├── reviews.module.ts
├── reviews.controller.ts        # GET /, GET /filters, GET /me, POST /, PATCH /:reviewId, DELETE /:reviewId
├── reviews.service.ts           # CRUD + filters + rating summary + my-reviews
├── reviews.repository.ts        # Prisma queries (countByMovie, getRatingSummary, ...)
├── dto/
│   ├── get-reviews.dto.ts       # movieSlug, sort, pagination, lang
│   ├── get-my-reviews.dto.ts    # skip, limit, sort, lang (user from auth)
│   ├── create-review.dto.ts     # movieSlug, rating, comment
│   └── update-review.dto.ts     # rating?, comment?
└── schemas/
    ├── review.response.schema.ts       # public review shape (+ spec)
    └── my-review.response.schema.ts    # own review + movie card (+ spec)
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/reviews` | No | Paginated reviews for a movie + rating summary (query: movieSlug, sort, pagination, lang) |
| GET | `/api/v1/reviews/filters` | No | List review filter options (recent, highest, lowest) |
| GET | `/api/v1/reviews/me` | Bearer/cookie | Current user's reviews with movie cards (query: skip, limit, sort, lang) |
| POST | `/api/v1/reviews` | JWT | Create review (movieSlug, rating, comment) |
| PATCH | `/api/v1/reviews/:reviewId` | JWT | Update own review |
| DELETE | `/api/v1/reviews/:reviewId` | JWT | Delete own review |

### 3.14 Wishlist Module ✅ IMPLEMENTED

```
src/modules/wishlist/
├── wishlist.module.ts
├── wishlist.controller.ts       # GET /, POST /:movieId, DELETE /:movieId (@Public() + ReadAuthGuard)
├── wishlist.service.ts          # getWishlist, addToWishlist, removeFromWishlist
├── wishlist.repository.ts       # Prisma queries (composite-key entry)
└── schemas/
    └── wishlist.response.schema.ts       # entry + movie card payload (status included)
```

All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie — not JWT-only), always user-scoped (no 403 path). `GET /` returns newest-first items shaped by `makeWishlistItemSchema(lang)`; duplicate POST → 409 `ALREADY_WISHLISTED` (P2002); unknown movie → 404.

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/wishlist` | Bearer/cookie | Current user's wishlist with movie cards (query: lang) |
| POST | `/api/v1/wishlist/:movieId` | Bearer/cookie | Add movie to wishlist |
| DELETE | `/api/v1/wishlist/:movieId` | Bearer/cookie | Remove movie from wishlist |

### 3.15 Notifications Module ✅ IMPLEMENTED

```
src/modules/notifications/
├── notifications.module.ts
├── notifications.controller.ts  # GET /, PATCH /read-all, PATCH /:id/read (@Public() + ReadAuthGuard)
├── notifications.service.ts     # getNotifications, markRead/markAllRead + notify* producers (never throws)
├── notifications.repository.ts  # inbox queries + display-data lookups (user name, movie title)
├── notifications.gateway.ts     # push-only Socket.IO gateway (ZERO @SubscribeMessage)
├── notification-publisher.ts    # NOTIFICATION_PUBLISHER token + interface (REST ↔ realtime seam)
├── constants.ts                 # NOTIFICATION_TYPES + NOTIFICATION_EVENT 'notification:new'
├── templates.ts                 # EN notice renderers (names/titles baked in)
├── dto/
│   └── get-notifications.dto.ts # page (≥1) + limit (1–50)
└── schemas/
    └── notification.response.schema.ts   # shaped inbox row (+ spec)
```

All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie), user-scoped with owner-or-404 on `:id`. **REST is the source of truth**; the gateway is an additive push layer. Producers live in `payments.service` / `ticket-transfer.service` / `ticket-refund.service`, emit **after** the DB transaction commits (fire-and-forget via `void`), pass **IDs only**, and let the repository resolve display data (name/movie title) into EN text via `templates.ts`. The gateway has no message handlers, so global guards/interceptors/filters never run on the socket context — auth is resolved once in `handleConnection` (`handshake.auth.token` → `JwtService.verify` → room `user:<id>`, else `disconnect`). Cross-instance fan-out uses a Redis pub/sub adapter (`RedisIoAdapter` in `main.ts`).

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/notifications` | Bearer/cookie | Inbox (newest first) + `unreadCount` (query: page, limit) |
| PATCH | `/api/v1/notifications/read-all` | Bearer/cookie | Mark all read → `{ updated }` |
| PATCH | `/api/v1/notifications/:id/read` | Bearer/cookie | Mark one read (owner-or-404) |
| WS | `/socket.io` (`notification:new`) | token in handshake | Push new notification to the owner's room |

### 3.16 Users Module ✅

```
src/modules/users/
├── users.module.ts
├── users.controller.ts          # GET /, GET /search, PATCH / (JwtAuthGuard, prefix "user")
├── users.service.ts             # getUserById, updateUserById, findRecipientByEmail
├── users.repository.ts          # Prisma queries
├── dto/
│   ├── update-user.dto.ts
│   └── search-user.dto.ts        # exact-email transfer recipient lookup
└── schemas/
    ├── user.response.schema.ts
    └── recipient.response.schema.ts
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/user` | JWT | Get current user profile |
| PATCH | `/api/v1/user` | JWT | Update current user profile |
| GET | `/api/v1/user/search` | Bearer/cookie | Transfer recipient lookup by exact email (query: email; owner-or-404 — unknown email or self) |

## Step 4: Production Readiness — PENDING

> **Audit: 2026-10-02, re-checked 2026-10-10** — ticks reflect actual code state (34/61).
> Tags: `[now]` = do now, low effort · `[blocked]` = waiting on modules not yet written · `[before deploy]` = before deploy/demo · `[prod only]` = real production only

### Level 1 — Foundation

- [x] NestJS modular architecture
- [ ] TypeScript strict — *missing `"strict": true`; `noImplicitAny: false` and `strictBindCallApply: false` are explicitly disabled* `[now]`
- [x] pnpm
- [x] Environment configuration — *`@nestjs/config` loads `.env.local`; every variable validated by zod in `env.validation.ts` (bad env fails boot); `.env.example` committed*
- [x] Prisma
- [x] PostgreSQL
- [x] DTO validation — *global `ValidationPipe({ whitelist, transform })`*
- [x] Global exception handling — *three-filter chain: `HttpExceptionFilter` (envelope + status → code map, 5xx/429 logged), `PrismaExceptionFilter` (P2002 → 409 `CONFLICT`/`EMAIL_EXISTS`, P2025 → 404, unknown codes logged), `UnknownExceptionFilter` (catch-all 500 + logging)*
- [x] Swagger
- [x] ESLint
- [x] Prettier

### Level 2 — Security

- [x] Authentication — *JWT access + refresh rotation (DB table, revoked flag, daily cleanup cron)*
- [x] Authorization — *`GlobalAuthGuard` registered as `APP_GUARD`: deny-by-default JWT; `@Public()` opts a route out*
- [x] RBAC — *`RolesGuard` + `@Roles()` are wired as `APP_GUARD`; the gate endpoint `POST /tickets/check-in` is the first `@Roles('ADMIN')` route*
- [x] Resource ownership — *reviews enforced via `getOwnedReview()`, users self-only via `@CurrentUser()`, bookings ownership enforced (foreign id → 404); tickets owner-scoped (`getTicketsByOwnerId`) + owner-or-404 on detail paths*
- [x] Password hashing — *bcrypt, 10 rounds*
- [x] JWT security — *secret/expiry from env, httpOnly+secure+sameSite cookie, rotation + revoke; refresh token still stored plaintext in DB*
- [x] CORS — *allowlist from `CORS_ORIGINS` (comma-separated env), `credentials: true`*
- [x] Helmet — *enabled in `main.ts` (CSP relaxed only so Swagger UI renders)*
- [x] Rate limiting — *global `ThrottlerGuard` (`APP_GUARD`, 100 req/60 s/IP) plus `@Throttle` on `login`/`register`/`refresh`*
- [x] Input validation — *global `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })` → unknown fields are a 400*
- [ ] Secret management — *demo creds `admin@primseat.com`/`password123` live in DB + `prisma/sql/backup.sql`; `REFRESH_TOKEN_SECRET` is dead config* `[now]`
- [x] Swagger env-gate — *`/docs` gated in `main.ts` (`ENABLE_SWAGGER=true` to force, default off in production)*
- [ ] Real payment gateway — *`POST /payments/:bookingId/pay` is a 50/50 simulation; production needs VNPay/Momo redirect + callback + signature verification + an append-only payment-attempt log (the current `Payment` row is overwritten on retry)* `[blocked]`
- [ ] Auth completeness — *no forgot-password / change-password endpoints (`PATCH /user` covers fullname/phone/dob only); a forgotten password means a permanently locked account* `[now]`
- [ ] Admin bootstrap — *register only creates `USER` (`role` defaults to `"USER"`, no API path to `ADMIN`); seeds are removed, so a fresh prod DB has no admin and no content-management path — decide: admin CRUD phase or a documented SQL bootstrap* `[now]`
- [ ] Refresh-token reuse detection — *rotation + revoked-check exist, but presenting an already-revoked token only throws instead of revoking the token family/session* `[now]`
- [x] Trust proxy — *`TRUST_PROXY=true` sets `express trust proxy`; default off*
- [ ] HTTPS required in production — *`COOKIE_SECURE` is env-driven (default `true`) so login breaks over plain HTTP: prod must terminate TLS, and `COOKIE_SECURE=false` is only for LAN/HTTP testing* `[before deploy]`

### Level 3 — Reliability

- [x] Database transactions — *interactive `$transaction` in booking create + seat holds; batch `$transaction([...])` in the cleanup cron (booking flow)*
- [x] Unique constraints — *email, slug, seat, payment, review, refresh token — comprehensive*
- [x] Concurrency control — *`SeatReservation` with `@@unique([showtimeId, seatId])` is the live-availability arbiter; `BookingSeat` stays history with no extra unique. Race on insert → P2002 → 409 `SEAT_TAKEN` — see `docs/booking-api-contract.md` §3/§5. Transfer creation has its own in-DB arbiter, the partial unique index `ticket_transfer_one_pending_per_ticket` (raw SQL; [`database.md`](docs/database.md) §6) → P2002 → 409 `CONFLICT` (api-contract §7)*
- [ ] Idempotency — *momo/vnpay webhooks + booking creation when the client retries* `[blocked]`
- [ ] Payment webhook verification — *`src/integrations/` has only `redis/`; momo/vnpay/qr/email are still empty* `[blocked]`
- [ ] Retry strategy — `[blocked]`
- [x] Background jobs — *`ScheduleModule` enabled; refresh-token purge (daily 02:00) + booking sweep (every minute: stale `pending` bookings → `expired`, their payments → `failed`, seats freed) + ticket expiry sweep (every minute: `active` tickets whose showtime ended → `expired` and their still-open transfers → `cancelled`, one transaction). Seat holds are **not** swept — each is a Redis key that expires on its own after 600 s*
- [x] Graceful shutdown — *`app.enableShutdownHooks()` plus `PrismaService`/`RedisService` `onModuleDestroy`*
- [x] Health checks — *`GET /api/v1/health` (Terminus): `database` + `redis` separately, 503 on failure — api-contract §9*
- [x] Hot-path indexes — *`Showtime @@index([movieId, date])`, `Review @@index([movieId])`, `Booking @@index([userId, showtimeId])` (+ `status/expiresAt`, ticket/token indexes) via `20261006153043_add_hot_path_indexes`*
- [x] Request timeout + body limit — *`httpServer.requestTimeout = 15000`, `json({ limit: '1mb' })`, `urlencoded({ limit: '1mb' })`*
- [ ] Money-type convention — *booking/seat/combo responses `Number()` every Prisma `Decimal` today (verified); keep the rule — every new money field must convert before leaving the service, otherwise JSON carries strings* `[now]`

### Level 4 — Operations

- [ ] Structured logging — *`Logger` in 13 files: exception filters (5xx/429/Prisma), `AccessLogMiddleware` (one line per request: requestId, user id, method, URL, status, duration — never body/headers/cookies), payments outcome, the full auth lifecycle (register/login/logout/refresh rotation/refresh-token reuse/cron count), plus the Redis and cache paths. Levels gated by `NODE_ENV` (`production → fatal/error/warn/log`, so cache `debug` stays off). Output is still console text (not JSON), and there is no metrics/tracing* `[now]`
- [x] Request ID + access log — *`RequestIdMiddleware` on every request (echoed as `X-Request-Id`); `AccessLogMiddleware` is registered **first** in `main.ts` — before CORS/helmet — so unmatched routes, CORS rejections and body-parser failures are logged too. One `log` line per request with requestId, user id, method, URL, status and duration*
- [ ] Metrics `[prod only]`
- [ ] Tracing `[prod only]`
- [ ] Docker — *`docker-compose.dev.yml` runs local Postgres 18 + Redis (`pnpm infra:start/stop`); `Dockerfile` + `docker-compose.prod.yml` (api + postgres + redis + nginx, `migrate deploy` at boot, TLS via host certbot) cover VPS single-host deploy; no CI yet* `[before deploy]`
- [ ] CI/CD — *no workflow* `[before deploy]`
- [ ] Database backup — *include a restore drill: an untested backup is not a backup* `[before deploy]`
- [x] Migration strategy — *13 migrations committed (through `20261018085452_add_one_pending_transfer_per_ticket`); deploys use `migrate deploy` via `db:deploy` script (`db:migrate` still runs `migrate dev`)*
- [ ] Monitoring `[prod only]`
- [ ] Alerting `[prod only]`
- [ ] Staging environment + deploy runbook — *`docs/demo-runbook.md` covers local demo only; production needs a staging env, deploy steps (`migrate deploy`, env, HTTPS) and a rollback procedure (backup restore)* `[before deploy]`
- [ ] Dependency audit in CI — *run `pnpm audit` on every build; no bot configured* `[before deploy]`

### Tests

- [x] Unit tests — *33 `*.spec.ts` files / 128 tests, all passing (`pnpm test`)*
- [ ] E2E tests — *`test/app.e2e-spec.ts` is still the Hello World template* `[before deploy]`
- [ ] Tests pass in CI `[before deploy]`
