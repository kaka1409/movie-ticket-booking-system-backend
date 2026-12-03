# PrimeSeat - Backend

Backend API server for PrimeSeat movie ticket booking system. Built with NestJS, PostgreSQL, and Prisma ORM. Provides RESTful API endpoints for the PrimeSeat frontend application.

## Tech Stack

- **NestJS 11** (Node.js framework)
- **TypeScript**
- **PostgreSQL** (database)
- **Prisma 7** (ORM — `prisma-client` provider with driver adapter)
- **Redis 7** (ioredis — soft seat holds + response cache)
- **JWT** (`@nestjs/jwt` + `passport` + `passport-jwt`) (authentication)
- **bcrypt** (password hashing)
- **class-validator + class-transformer** (DTO validation)
- **@nestjs/swagger** (API documentation)
- **@nestjs/terminus** (`GET /health` — DB + Redis probe)

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm
- Docker (PostgreSQL + Redis via `pnpm infra:start`)

### Install & Run

```bash
pnpm install
# Fill POSTGRES_USER/PASSWORD/DB in `.env.local` (placeholders in .env.example)
pnpm infra:start                  # Postgres on :9000 + Redis on :9001 (coexists with native services)
cp .env.example .env.local          # configure database URL + JWT secret
# Edit .env.local with your actual DATABASE_URL (user/db must match POSTGRES_*)
pnpm prisma generate                # generate Prisma Client
pnpm prisma migrate dev           # apply all migrations (creates 39 tables)
pnpm run start:dev                  # start dev server on port 8080
```

> Without Redis the API still boots and every route works except `PUT/GET/DELETE /seat-holds`, which answers `503 SERVICE_UNAVAILABLE` — there is no database fallback by design. `GET /health` reports `redis` and `database` separately.

> Demo setup with data restore and walkthrough: [`docs/demo-runbook.md`](docs/demo-runbook.md).

### Environment Variables (.env.local)

```bash
PORT=8080
DATABASE_URL="postgresql://postgres:password@localhost:9000/primeseat?schema=public"
JWT_SECRET="your-secret-key-here"
JWT_EXPIRES_IN="1h"
REFRESH_TOKEN_SECRET="your-refresh-token-secret-here"
REFRESH_TOKEN_EXPIRES_IN="30d"
TICKET_QR_SECRET="your-32-plus-char-random-secret-here-please"   # required — signs the check-in QR payload

# Redis (seat holds + response cache) — pnpm infra:start
REDIS_HOST=localhost
REDIS_PORT=9001
REDIS_DB=0

# Payments — `simulated` is the built-in demo provider (no external account);
# real MoMo credentials are only needed once PAYMENT_GATEWAY_MODE != "simulated"
PAYMENT_GATEWAY_MODE="simulated"      # simulated | sandbox | live
PUBLIC_API_BASE_URL="https://your-public-api-host"   # base for the provider's IPN callback
FE_BASE_URL="http://localhost:3000"
SIMULATED_GATEWAY_SECRET="not-a-real-key-only-signs-demo-payloads"
MOMO_API_BASE_URL="https://test-payment.momo.vn"     # live: https://payment.momo.vn (boot guard)
MOMO_PARTNER_CODE=""
MOMO_ACCESS_KEY=""
MOMO_SECRET_KEY=""
MOMO_ENABLED="false"                  # sales switch only — webhooks/sync still resolve the adapter
MOMO_PARTNER_NAME="PrimeSeat"
MOMO_STORE_ID="PrimeSeatStore"
MOMO_REQUEST_TYPE="captureWallet"
MOMO_HTTP_TIMEOUT_MS=10000
```

> Dev infra uses non-standard host ports (`127.0.0.1:9000` PG, `127.0.0.1:9001` Redis) so containers coexist with native Windows services — keep `DATABASE_URL`/`REDIS_PORT` in sync with `docker-compose.dev.yml`. `pnpm infra:stop` stops both; single-service stop = `docker-compose -f docker-compose.dev.yml --env-file .env.local stop postgres|redis`. Data persists in the `pg-data` / `redis-data` volumes. Refresh-cookie `sameSite` follows `COOKIE_SAMESITE` (`strict` default; `none` for cross-site frontends, requires secure).

Env is validated at boot (`src/config/env.validation.ts`, zod) — a missing key fails startup with the key named.

Convention: `.env.example` (committed, template) and `.env.local` (gitignored, actual values).

### Production deploy (VPS single-host + Vercel frontend)

`Dockerfile` + `docker-compose.prod.yml` (api + postgres + redis + nginx, self-contained — dev file is not used) + `nginx/nginx.conf`. Secrets live in `.env.production` on the server (template: `.env.production.example`, never committed, you fill it in).

```bash
# On the VPS, in the repo dir:
cp .env.production.example .env.production   # then fill every value yourself
# nginx/nginx.conf: replace YOUR-DOMAIN (both server blocks + cert paths)

# 1. TLS bootstrap (nginx can't boot nginx.conf before certs exist):
#    point the nginx volume at nginx.conf.init, up nginx, then on the host:
certbot certonly --webroot -w <repo>/nginx/html -d YOUR-DOMAIN
#    point the volume back at nginx.conf

# 2. Data (first deploy): pg_dump the dev container DB, pg_restore into the
#    VPS postgres (`exec postgres …` — no published ports by design).
#    _prisma_migrations restores along, so boot-time `migrate deploy` is a no-op.

# 3. Every prod command carries --env-file (compose interpolation reads it):
docker-compose --env-file .env.production -f docker-compose.prod.yml up -d --build
docker-compose --env-file .env.production -f docker-compose.prod.yml ps
```

Verify: `GET https://YOUR-DOMAIN/api/v1/health` → 200; login + refresh from the Vercel frontend (cross-site cookie needs `COOKIE_SAMESITE=none` + `COOKIE_SECURE=true`); one hold→booking→pay loop; `/docs` → 404 (`ENABLE_SWAGGER=false`); access log shows the real client IP (`TRUST_PROXY=true`).

Renewals: host cron `certbot renew` + `docker-compose --env-file .env.production -f docker-compose.prod.yml exec nginx nginx -s reload`. Rollback: rebuild the previous image tag (`primseat-api:<date>`) or restore the pre-deploy dump.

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
├── app.module.ts              # Root module (ConfigModule, Throttler, global guards, domain modules)
├── common/                    # Shared utilities (cross-cutting)
│   ├── cache/                 # CacheModule + CacheInvalidationService
│   ├── constants/             # App constants (booking TTLs, cancellation window, error codes)
│   ├── decorators/            # @CurrentUser, @Roles, @Public, @Cache, @Idempotent
│   ├── filters/               # HttpExceptionFilter, PrismaExceptionFilter, UnknownExceptionFilter
│   ├── guards/                # GlobalAuthGuard, JwtAuthGuard, ReadAuthGuard, OptionalReadAuthGuard, RolesGuard
│   ├── idempotency/           # Idempotency-Key store + service (infrastructure, no controller)
│   ├── interceptors/          # TransformInterceptor, CacheInterceptor, IdempotencyInterceptor
│   ├── middlewares/           # RequestId, AccessLog
│   ├── pipes/                 # (placeholder)
│   ├── response/              # SuccessResponse wrapper + AppException
│   ├── types/                 # DatabaseClient, AuthenticatedUser, JwtPayload, JsonRecord
│   └── utils/                 # duration, locale, seat-label, token-hash
├── config/                    # env.validation.ts (zod, fail-fast at boot)
├── database/
│   └── prisma/                # PrismaService + PrismaModule (global)
├── generated/
│   └── prisma/                # Prisma client (generated, committed)
├── integrations/              # Third-party integrations
│   └── redis/                 # ✅ RedisService + RedisModule · email/ qr/ vnpay/ placeholders
│                              #   (payment adapters live in modules/payments/gateways/, not here)
└── modules/                   # one directory per feature (see Structure conventions)
    ├── auth/  users/  movies/  genres/  movie-formats/  age-ratings/
    ├── cinemas/  showtimes/  reviews/  wishlist/  combo/  food/
    ├── seats/  bookings/  payments/  tickets/  notifications/  health/
    └── cast/  refunds/   # ⬜ empty placeholders (kept for future)
```

> **Structure conventions**: each domain module is `controller → service → repository` and owns a `<feature>.repository.ts` (services never inject `PrismaService`; exceptions: `health`, `database/prisma`, `common/guards`). **One declaration per file**: request DTOs in `dto/` (one class each), zod response schemas in `schemas/` (a schema keeps its `z.infer` alias), aggregate mappers in `mappers/` (always a folder when present; keeps its `*_INCLUDE` const + payload alias), interfaces in `interfaces/` (`*.interface.ts`), type aliases in `types/` (`*.type.ts`, a const-derived union ships with its array), pure functions in `utils/` (`*.util.ts`), error classes in `errors/` (`*.error.ts`). Multiple services go in `services/` (a single service sits at the module root); multiple controllers go in `controllers/` (a single controller sits at the module root). Shared cross-domain aliases live in `src/common/types/`. Specs are co-located and follow the file name; there are no `index.ts` barrels. See [`AGENTS.md`](AGENTS.md#key-conventions) and [`docs/architecture.md`](docs/architecture.md).

> `cast` and `refunds` are empty placeholder directories. Check-in is not a separate module — the gate endpoint (`POST /api/v1/admin/tickets/check-in`, ADMIN-only) lives in `tickets/`. `notifications/` also hosts the push-only Socket.IO gateway (served by a `RedisIoAdapter` in `main.ts`).

## Database

Schema reference: [`docs/database.md`](docs/database.md) — table inventory, FK/restore order, unique constraints, status vocabularies.

- 39 tables (user, refresh_token, email_token, email_message, movie, genre, movie_genre, format, age_rating, cast_member, movie_cast, movie_research_candidate, movie_research_run, cinema, room, seat_type, seat, room_seat_config, showtime, booking, booking_seat, seat_reservation, combo, booking_combo, food_item, booking_food, payment_method, payment, ticket, ticket_transfer, ticket_modification, refund, settlement_reconciliation, review, review_vote, wishlist, notification, idempotency_key)
- Paid transfer is whole-ticket: `ticket_transfer` carries `amount` (the booking total frozen at offer time) and `payment_expires_at`; the recipient's charge is a `payment` row with `kind = 'transfer'` + `transfer_id`. There is no seat-subset table and no snack flag.
- `format` and `age_rating` are real lookups (`showtime.format_id` / `movie.age_rating_id` FKs) seeded with `2D`/`IMAX`/`4DX` and `P`/`PG-13`/`R`/`NC-17`; `GET /movies` filters by name (`?format=IMAX&ageRating=PG-13`)
- Demo data (36 movies, 6 cinemas / 30 rooms, 750 showtimes, 4 combos, 8 food items — dump snapshot 2026-10-21) — full pg_dump backup: `prisma/sql/backup.sql`
- Movie model has 3 featured fields: `is_featured` (Boolean), `featured_label` (String), `featured_description` (Text)

## API Endpoints

All endpoints use `/api/v1/` prefix. Full request/response contracts: [`docs/api-contract.md`](docs/api-contract.md).

### Implemented

| Module        | Method             | Path                                            | Auth                   | Description                                                                                                                                                   |
| ------------- | ------------------ | ----------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth          | POST               | `/api/v1/auth/register`                         | No                     | Register new user — returns accessToken + user                                                                                                                |
| Auth          | POST               | `/api/v1/auth/login`                            | No                     | Login — returns accessToken + user, sets httpOnly `refreshToken` cookie                                                                                       |
| Auth          | POST               | `/api/v1/auth/refresh`                          | No                     | Rotate refresh cookie → new accessToken + user                                                                                                                |
| Auth          | POST               | `/api/v1/auth/logout`                           | No                     | Revoke refresh token, clear cookie                                                                                                                            |
| Auth          | POST               | `/api/v1/auth/verify-email`                     | No                     | Consume VERIFY_EMAIL token → stamp `email_verified_at` (400 `EMAIL_TOKEN_INVALID`)                                                                            |
| Auth          | POST               | `/api/v1/auth/resend-verification`              | No                     | Always 200; rotates + resends verify mail for unverified accounts                                                                                            |
| Auth          | POST               | `/api/v1/auth/forgot-password`                  | No                     | Always 200; emails a RESET_PASSWORD link                                                                                                                      |
| Auth          | POST               | `/api/v1/auth/reset-password`                   | No                     | Consume token + set password + revoke all sessions in one tx                                                                                                  |
| User          | GET                | `/api/v1/user`                                  | JWT                    | Get current user profile                                                                                                                                      |
| User          | PATCH              | `/api/v1/user`                                  | JWT                    | Update current user profile                                                                                                                                   |
| User          | GET                | `/api/v1/user/search`                           | Bearer/cookie          | Transfer recipient lookup by exact email (query: email) — 404 for unknown/self                                                                                |
| Movies        | GET                | `/api/v1/movies`                                | No                     | List movies (query: status, search, genres, ratingMin, ratingMax, durationMin, durationMax, format, ageRating, releaseFrom, releaseTo, featured, page, limit) |
| Movies        | GET                | `/api/v1/movies/:slug`                          | No                     | Movie detail (genres, cast)                                                                                                                                   |
| Genres        | GET                | `/api/v1/genres`                                | No                     | Active genres (filter options)                                                                                                                                |
| Formats       | GET                | `/api/v1/formats`                               | No                     | Active showtime formats (filter options — empty table)                                                                                                        |
| Age Ratings   | GET                | `/api/v1/age-ratings`                           | No                     | Active age ratings (filter options — empty table)                                                                                                             |
| Cinemas       | GET                | `/api/v1/cinemas`                               | No                     | List cinemas with rooms                                                                                                                                       |
| Cinemas       | GET                | `/api/v1/cinemas/:id`                           | No                     | Cinema detail by ID (with rooms)                                                                                                                              |
| Showtimes     | GET                | `/api/v1/showtimes`                             | No                     | Showtimes for a movie + date, grouped by cinema (query: movieSlug, date, cinemaId)                                                                            |
| Showtimes     | GET                | `/api/v1/showtimes/dates`                       | No                     | Available showtime dates for a movie (query: movieSlug)                                                                                                       |
| Showtimes     | GET                | `/api/v1/showtimes/:id`                         | No                     | Showtime detail by ID                                                                                                                                         |
| Reviews       | GET                | `/api/v1/reviews`                               | No                     | Paginated reviews for a movie + rating summary (query: movieSlug, sort, pagination, lang)                                                                     |
| Reviews       | GET                | `/api/v1/reviews/filters`                       | No                     | Review filter options                                                                                                                                         |
| Reviews       | GET                | `/api/v1/reviews/me`                            | Bearer/cookie          | Current user's reviews with movie cards                                                                                                                       |
| Reviews       | POST               | `/api/v1/reviews`                               | JWT                    | Create review (movieSlug, rating, comment)                                                                                                                    |
| Reviews       | PATCH              | `/api/v1/reviews/:reviewId`                     | JWT                    | Update own review                                                                                                                                             |
| Reviews       | DELETE             | `/api/v1/reviews/:reviewId`                     | JWT                    | Delete own review                                                                                                                                             |
| Reviews       | GET                | `/api/v1/reviews/votes`                         | Bearer/cookie          | The caller's own votes on one movie's reviews (query: movieSlug)                                                                                              |
| Reviews       | PUT                | `/api/v1/reviews/:reviewId/vote`                | JWT                    | Set the caller's helpfulness vote (body `value`: up \| down; no self-vote)                                                                                    |
| Reviews       | DELETE             | `/api/v1/reviews/:reviewId/vote`                | JWT                    | Clear the caller's vote (idempotent)                                                                                                                          |
| Seats         | GET                | `/api/v1/seats?showtimeId=`                     | No (optional identity) | Seat map for showtime (prices + maxSeats + holdTTL embedded — contract §4.1)                                                                                  |
| Seat holds    | PUT / GET / DELETE | `/api/v1/seat-holds`                            | JWT                    | Soft seat hold with TTL (contract §4.6–4.8)                                                                                                                   |
| Combo         | GET                | `/api/v1/combos`                                | No                     | List combos                                                                                                                                                   |
| Food          | GET                | `/api/v1/food-items`                            | No                     | List food items (query: category)                                                                                                                             |
| Food          | GET                | `/api/v1/food-categories`                       | No                     | List food categories                                                                                                                                          |
| Bookings      | POST               | `/api/v1/bookings`                              | JWT                    | Create booking (contract §4.9)                                                                                                                                |
| Bookings      | GET                | `/api/v1/bookings/:id`                          | JWT or refresh cookie  | Get booking detail (contract §4.11)                                                                                                                           |
| Payments      | GET                | `/api/v1/payment-methods`                       | No                     | Payment-method catalog from the `payment_method` table (with computed `enabled`)                                                                              |
| Payments      | POST               | `/api/v1/payments/:bookingId/create`            | JWT                    | Open a payment intent → returns the QR the app renders (contract §4.12)                                                                                       |
| Payments      | GET                | `/api/v1/payments/:bookingId/intent`            | JWT                    | Live intent (survives a reload) — contract §4.13                                                                                                              |
| Payments      | POST               | `/api/v1/payments/:bookingId/simulate`          | JWT                    | **Demo only** — signed IPN through the real webhook path (contract §4.14)                                                                                     |
| Payments      | POST               | `/api/v1/payments/:bookingId/sync`              | JWT                    | Reconcile with the provider when a webhook was lost (contract §4.15)                                                                                          |
| Payments      | POST               | `/api/v1/payments/ipn/:provider`                | Provider signature     | Webhook: verify → capture → settle or refund → `204` (contract §4.16)                                                                                         |
| Payments      | POST               | `/api/v1/payments/:bookingId/pay`               | JWT                    | **Legacy** server simulation (contract §4.10)                                                                                                                 |
| Payments      | POST               | `/api/v1/payments/transfers/:transferId/create` | JWT                    | Open the recipient's charge for an accepted transfer (`kind='transfer'`) — contract §7.4                                                                      |
| Payments      | GET                | `/api/v1/payments/transfers/:transferId/intent` | JWT                    | Live transfer intent (`404` = never opened) — contract §7.4                                                                                                   |
| Payments      | POST               | `/api/v1/payments/transfers/:transferId/simulate` | JWT                  | **Demo only** — signed IPN for the transfer attempt — contract §7.4                                                                                           |
| Payments      | POST               | `/api/v1/payments/transfers/:transferId/sync`   | JWT                    | Reconcile the transfer attempt with the provider — contract §7.4                                                                                              |
| Tickets       | GET                | `/api/v1/tickets/upcoming`                      | Bearer/cookie          | Upcoming tickets                                                                                                                                              |
| Tickets       | GET                | `/api/v1/tickets/past`                          | Bearer/cookie          | Past tickets                                                                                                                                                  |
| Tickets       | GET                | `/api/v1/tickets/:id`                           | Bearer/cookie          | Ticket detail + QR                                                                                                                                            |
| Tickets       | GET                | `/api/v1/tickets/:id/modify/eligible-showtimes` | Bearer/cookie          | Eligible showtimes for modify                                                                                                                                 |
| Tickets       | POST               | `/api/v1/tickets/:id/transfer`                  | Bearer/cookie          | Open a whole-ticket offer (`{recipientEmail}`), priced at the booking total — contract §7.4                                                                    |
| Tickets       | DELETE             | `/api/v1/tickets/:id/transfer`                  | Bearer/cookie          | Withdraw the offer (`409 TRANSFER_PAYMENT_IN_PROGRESS` while the recipient is paying)                                                                         |
| Tickets       | POST               | `/api/v1/tickets/transfers/:transferId/accept`  | Bearer/cookie          | Recipient accepts → `awaiting_payment` + a 15-min payment window — contract §7.4                                                                              |
| Tickets       | POST               | `/api/v1/tickets/transfers/:transferId/decline` | Bearer/cookie          | Recipient declines (`pending` or `awaiting_payment`) — contract §7.4                                                                                          |
| Tickets       | PATCH              | `/api/v1/tickets/:id/modify`                    | Bearer/cookie          | Modify showtime/seats                                                                                                                                         |
| Tickets       | POST               | `/api/v1/tickets/:id/cancel`                    | Bearer/cookie          | Cancel ticket + refund                                                                                                                                        |
| Tickets       | POST               | `/api/v1/admin/tickets/check-in`                      | Bearer JWT + `ADMIN`   | Gate scan: verify QR payload → `active → used` (contract §7)                                                                                                  |
| Wishlist      | GET                | `/api/v1/wishlist`                              | Bearer/cookie          | User wishlist, newest first (contract §5)                                                                                                                     |
| Wishlist      | POST               | `/api/v1/wishlist/:movieId`                     | Bearer/cookie          | Add to wishlist (contract §5)                                                                                                                                 |
| Wishlist      | DELETE             | `/api/v1/wishlist/:movieId`                     | Bearer/cookie          | Remove from wishlist (contract §5)                                                                                                                            |
| Notifications | GET                | `/api/v1/notifications`                         | Bearer/cookie          | Inbox, newest first + `unreadCount` (query: lang, page, limit; contract §10)                                                                                  |
| Notifications | PATCH              | `/api/v1/notifications/read-all`                | Bearer/cookie          | Mark all read (contract §10)                                                                                                                                  |
| Notifications | PATCH              | `/api/v1/notifications/:id/read`                | Bearer/cookie          | Mark one read (contract §10)                                                                                                                                  |
| Realtime      | WS                 | `/socket.io` (`notification:new`)               | Token in handshake     | Socket.IO push of new notifications (contract §11)                                                                                                            |
| Health        | GET                | `/api/v1/health`                                | No                     | Readiness probe — `database` + `redis` checks; any failure → 503                                                                                              |

All admin rows below require **JWT + `ADMIN` role** (`@Roles('ADMIN')`); every write invalidates the response-cache namespaces it denormalizes.

| Module                          | Method             | Path                                            | Description                                                                                                   |
| ------------------------------- | ------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Movies admin                    | GET / POST / PATCH / DELETE | `/api/v1/admin/movies`, `/api/v1/admin/movies/:slug` | Admin movie table, create/update/delete keyed on `:slug` (delete → 409 `MOVIE_IN_USE`) |
| Movies cast admin               | GET / POST / PATCH / DELETE | `/api/v1/admin/movies/:slug/cast`, `/api/v1/admin/movies/:slug/cast/:castId` | Cast management per movie (post-processing grain)  |
| Genres / Formats / Age Ratings  | GET admin list + POST / PATCH / DELETE  | `/api/v1/admin/{genres,formats,age-ratings}(…)`                   | Catalog CRUD incl. `isActive` toggle + `sortOrder`; delete → 409 `IN_USE` while movies/showtimes reference them |
| Cinemas admin                   | GET / POST / PATCH / DELETE | `/api/v1/admin/cinemas`, `/api/v1/admin/cinemas/:id` | Cinemas with room+count detail; delete only when room-free (409 `IN_USE`) |
| Rooms admin                     | POST / GET / PATCH / DELETE | `/api/v1/admin/rooms(…)`                                          | Room CRUD + `POST /api/v1/admin/rooms/:id/seat-layout` — the ONLY seat write path (swaps `RoomSeatConfig` + re-derives `Seat` in one tx; 409 `ROOM_IN_USE` once the room is scheduled) |
| Showtimes admin                 | POST / PATCH / DELETE | `/api/v1/admin/showtimes`, `/api/v1/admin/showtimes/:id`    | Create (overlap → 409 `SHOWTIME_CONFLICT`), edit, delete (`SHOWTIME_IN_USE`); `end_time` = start + duration + 15 min buffer |
| Food admin                      | GET / POST / PATCH / DELETE | `/api/v1/admin/food-items(…)`                                     | Snack-step CRUD incl. `isActive` toggle; delete only when no `_booking_food` history (409 `IN_USE` → deactivate instead) |
| Combo admin                     | GET / POST / PATCH / DELETE | `/api/v1/admin/combos(…)`                                         | Same semantics as food admin                                           |
| Users admin                     | GET / PATCH        | `/api/v1/admin/users`, `/api/v1/admin/users/:id`, `/api/v1/admin/users/:id/role`, `/api/v1/admin/users/:id/status` | User table (search/role/pagination), role change (403 `SELF_ROLE_CHANGE`, last-admin guard), ban/unban — ban revokes refresh tokens + login/refresh refuse `ACCOUNT_BANNED` |
| Payments admin                  | GET / PATCH        | `/api/v1/admin/payment-methods`, `/api/v1/admin/payment-methods/:id` | Catalog edit: labels/sortOrder/`isActive` toggle (`:id` IS the `PaymentMethod` enum; sellability = `isActive && gateway enabled`) |
| Reviews admin                   | GET / PATCH        | `/api/v1/admin/reviews/deleted`, `/api/v1/admin/reviews/:reviewId/restore` | Moderation queue of soft-deleted reviews + restore (owner deletes are hard and unrestorable)                        |

### Planned (not implemented yet)

| Module | Method | Path | Auth | Description                                                              |
| ------ | ------ | ---- | ---- | ------------------------------------------------------------------------ |
| _none_ | —      | —    | —    | Check-in is now implemented inside `tickets/` (`POST /admin/tickets/check-in`) |

> Booking-flow design (schema, concurrency, error codes, FE impact): [`docs/booking-api-contract.md`](docs/booking-api-contract.md).
>
> More docs: [`architecture.md`](docs/architecture.md) (internals) · [`demo-runbook.md`](docs/demo-runbook.md) (setup + walkthrough) · [`database.md`](docs/database.md) (schema)

## Prisma 7 Notes

This project uses Prisma 7 which has breaking changes from Prisma 5/6:

- **Driver adapter required** — `PrismaClient` must be instantiated with a `PrismaPg` adapter
- **Data backup** — full pg_dump at `prisma/sql/backup.sql`; seed scripts removed (managed via SQL in pgAdmin)
- **Generator provider** — Use `prisma-client` (not `prisma-client-js`)
- **No `url` in schema** — Database URL configured in `prisma7.config.ts`, not in `schema.prisma`

## Notes

- Frontend source: `../movie-ticket-booking-system-frontend/`
- Frontend expects API at `http://localhost:8080`
- Implemented endpoints match frontend TypeScript types in `features/*/types.ts`
- User field: `fullname` (not `name`) — map to `name` in API responses for frontend
