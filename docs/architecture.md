# Architecture

Technical overview of the backend â€” companion material for the project report; day-to-day dev notes live in [`AGENTS.md`](../AGENTS.md).

## 1. Stack & layering

- **NestJS 11** modular monolith, TypeScript, **PostgreSQL + Prisma 7** (`prisma-client` generator, `PrismaPg` driver adapter), **Redis 7** (ioredis â€” seat holds + response cache, Â§7), JWT auth (`@nestjs/jwt` + `passport`), Swagger, `@nestjs/schedule`, Terminus health checks.
- Runs on port **8080**, global prefix `/api/v1`.

```
HTTP client (frontend Next.js server actions / apiFetch)
        â”‚
Controller    route binding, DTO metadata, Swagger annotations,
              wraps results in SuccessResponse â€” no business logic
        â”‚
Service       business rules, transactions, cron jobs, AppException
        â”‚
Repository    Prisma query shaping + row â†’ API mapping
              (movies, cinemas, showtimes, reviews)
        â”‚
Service + PrismaService directly   (auth, users, genres, movie-formats,
              age-ratings, combo, food, seats, bookings, payments)
        â”‚
PrismaService  (@Global module) â€” PrismaClient over PrismaPg pool
```

> Repository-per-module is applied only where read queries are non-trivial; simpler modules call `PrismaService` from the service. Both follow the same controller â†’ service split.

**Module layout** â€” one directory per feature under `src/modules/`:

```
<feature>/
â”œâ”€â”€ <feature>.module.ts     # providers (services, guards with deps)
â”œâ”€â”€ <feature>.controller.ts # routes + @ApiTags/@ApiOperation
â”œâ”€â”€ <feature>.service.ts    # business logic
â”œâ”€â”€ <feature>.repository.ts # (read-heavy modules only)
â””â”€â”€ dto/                    # class-validator request DTOs
```

**Registered feature modules** (`app.module.ts`): Auth, Users, Movies, Reviews, Showtimes, Cinemas, Genres, MovieFormats, AgeRatings, Combo, Food, Payments, Seats, Bookings â€” plus `ConfigModule` (global, `.env.local`), `PrismaModule` (global), `RedisModule` (global â€” connection only, Â§7), `ScheduleModule`, `HealthModule`, `ThrottlerModule`. Empty placeholders exist for `tickets`, `checkin`, `cast`, `notifications`, `refunds`, `wishlist` (see `AGENTS.md` Step 3 for the plan).

---

## 2. Request lifecycle

```
request
  â”‚  access-log middleware                        (main.ts â€” registered FIRST,
  â”‚  â”‚  stamps hrtime, emits the line on res 'finish'; before CORS/helmet so
  â”‚  â”‚  unmatched routes and rejected requests are logged too)
  â”‚  cookie-parser middleware                      (main.ts)
  â”‚  global ValidationPipe { whitelist, transform, forbidNonWhitelisted }
  â”‚     â””â”€ per-param DTO validation â†’ 400 VALIDATION_ERROR
  â”‚  guards â€” applied per route, NOT globally       (@UseGuards)
  â”‚     â”œâ”€ JwtAuthGuard        Bearer JWT
  â”‚     â”œâ”€ ReadAuthGuard       Bearer OR refreshToken cookie
  â”‚     â””â”€ OptionalReadAuthGuard  Bearer OR cookie, no failure if absent
  â–¼
interceptor (inbound, per route)  CacheInterceptor          â† only where @Cache is set
  â”‚     Redis hit  â†’ cached payload, handler never runs
  â”‚     Redis miss/error â†’ handler; result written through with a TTL
  â–¼
controller â†’ service â†’ repository / PrismaService
  â–¼
interceptor (outbound)  TransformInterceptor                â† global, therefore OUTSIDE
  â”‚     SuccessResponse â†’ { data, meta? }  Â·  raw value â†’ { data }
  â–¼
response
```

> `CacheInterceptor` must restore a real `SuccessResponse` on a hit, otherwise
> `TransformInterceptor` (which runs after it, because global interceptors are
> registered outside route ones) would wrap the plain object a second time.
> See `src/common/interceptors/cache.interceptor.ts`.

**Errors** â€” any throw flows through the global filters (registered in `main.ts:25`), each covering its own family:

| Filter | Catches | Behaviour |
|---|---|---|
| `PrismaExceptionFilter` | Prisma known errors | `P2002` â†’ `409 CONFLICT`, `P2025` â†’ `404 NOT_FOUND` |
| `HttpExceptionFilter` | `HttpException` (incl. `AppException`) | `AppException` passes through with its explicit `error.code`; everything else maps status â†’ code (`400â†’VALIDATION_ERROR`, `401â†’UNAUTHORIZED`, `403â†’FORBIDDEN`, `404â†’NOT_FOUND`, `409â†’CONFLICT`, `429â†’RATE_LIMITED`, `500â†’INTERNAL_SERVER_ERROR`, `503â†’SERVICE_UNAVAILABLE`) |

Response shapes: see [`api-contract.md`](api-contract.md) Â§0 (success/error envelopes).

**Decorators**: `@CurrentUser()` (`src/common/decorators/current-user.ts`, exports the `AuthenticatedUser` shape) reads `req.user` populated by `JwtStrategy.validate` / `ReadAuthGuard`.

> **RBAC**: the `role` claim exists in JWTs but no `@Roles`/roles guard is enforced yet â€” tracked in the Production Readiness audit (`AGENTS.md`).

---

## 3. Authentication & session flow

```
POST /auth/register
  bcrypt.hash(password, 10) â†’ user row (role USER)

POST /auth/login
  bcrypt.compare âœ“ â†’ sign access JWT { sub: userId, role }
                      (expiry JWT_EXPIRES_IN, default 7d)
                    â†’ generate random 64-hex refresh token
                      â†’ refresh_token row (expiresAt = now + REFRESH_TOKEN_EXPIRES_IN, default 30d)
                    â†’ Set-Cookie: refreshToken
                        HttpOnly Â· Secure Â· SameSite=Strict Â· Path=/ Â· Max-Age=30d
  body â†’ { accessToken, user }   (refresh token never in the body)

POST /auth/refresh               â† cookie only
  DB lookup â†’ checks: exists Â· revoked = false Â· expiresAt > now
  â†’ revoke old row (rotation) â†’ new access JWT + new refresh row + rotated cookie

POST /auth/logout
  revoke DB row if cookie present â†’ clear cookie â†’ { message }

GET  /api/v1/user etc.            â† Authorization: Bearer <accessToken>
  JwtAuthGuard â†’ passport-jwt â†’ JwtStrategy.validate
  â†’ req.user { id, role, fullname, email }

GET  /api/v1/bookings/:id         â† Bearer OR refreshToken cookie
  ReadAuthGuard â€” the frontend keeps access tokens in RAM only,
  so server components (status pages) forward cookies instead;
  cookie path = DB lookup (revoked/expiresAt), not a JWT signature check
```

Cron: `cleanupExpiredRefreshTokens()` deletes expired rows **daily at 02:00**.

Frontend contract (see FE `AGENTS.md`): access token lives in React state (RAM) only; the cookie is managed by FE server actions; a mid-session `401` dispatches `UNAUTHORIZED_EVENT` â†’ clear state â†’ redirect to login.

Known gaps (audit): refresh tokens stored **plaintext** in DB; `REFRESH_TOKEN_SECRET` env is dead config (cookie is opaque random, not a JWT).

---

## 4. Module dependency order

```
common/ (decorators, guards, filters, interceptors, cache,
         response, constants, utils)
   â””â”€ integrations/redis       (RedisService â€” global, Â§7)
   â””â”€ auth â”€ users â”€ reviews          (identity & profile)
   â””â”€ movies â”€ genres / formats / age-ratings   (catalog)
   â””â”€ cinemas â”€ showtimes             (venue & schedule)
   â””â”€ seats â”€ combo â”€ food â”€ bookings â”€ payments   (booking flow)
```

Read the booking flow's concurrency/transaction design in [`booking-api-contract.md`](booking-api-contract.md) Â§3/Â§5 â€” it is the only part of the system with interactive transactions (`$transaction`) and uniqueness-driven concurrency control.

---

## 5. Background jobs

`ScheduleModule.forRoot()`; jobs live inside their feature services:

| Job | Schedule | What it does |
|---|---|---|
| `BookingsService.expireOverduePendingBookings` | every minute | flip `pending` bookings past `expires_at` â†’ `expired`, their `pending` payments â†’ `failed`, and delete their seat reservations (batched `$transaction`) â€” frees the seats |
| `AuthService.cleanupExpiredRefreshTokens` | daily 02:00 | delete expired `refresh_token` rows |

There is no soft-hold sweep any more: seat holds are Redis keys with a 600 s TTL that remove themselves. `POST /bookings` still lazily replaces the caller's own pending booking as a safety net when the cron lags (booking contract Â§5.3).

---

## 6. Configuration

- `ConfigModule` (global) loads **`.env.local`** (gitignored; `.env.example` is the committed template).
- `prisma7.config.ts` reads `DATABASE_URL` via `env()` for migrations.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `8080` |
| `DATABASE_URL` | PostgreSQL connection string | â€” |
| `JWT_SECRET` | access-token signing key | â€” |
| `JWT_EXPIRES_IN` | access-token TTL | `7d` |
| `REFRESH_TOKEN_SECRET` | *dead config* (see Â§3) | â€” |
| `REFRESH_TOKEN_EXPIRES_IN` | refresh-cookie/DB TTL | `30d` |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_DB` | Redis connection (seat holds + response cache) | `localhost` / `6379` / `0` |
| `REDIS_PASSWORD` | optional, sent only when set | â€” |

- **Env is validated at boot** by `src/config/env.validation.ts` (zod) via `ConfigModule.validate` â€” a missing/malformed `DATABASE_URL`, short `JWT_SECRET`, or a bad duration fails startup with the offending key named.
- **CORS**: origin comes from `CORS_ORIGINS` (comma-separated allowlist, default `http://localhost:3000`), `credentials: true`.
- **Swagger**: gated by `ENABLE_SWAGGER` (unset â†’ on unless `NODE_ENV=production`); UI at `http://localhost:8080/docs` (bearer scheme `JWT-auth`; response shapes documented in [`api-contract.md`](api-contract.md), not in Swagger).
- **`GET /health`**: Terminus probe â€” `database` (`PrismaHealthIndicator.pingCheck`) plus a `redis` `PING` with a 3 s timeout; either failing â†’ 503.

---

## 7. Redis

Two very different relationships to the same server:

| Consumer | Contract when Redis is down |
|---|---|
| **Seat holds** (`seat:{showtimeId}:{seatId}` â†’ `userId`, TTL 600 s) | **hard dependency** â€” `PUT/GET/DELETE /seat-holds` answer `503 SERVICE_UNAVAILABLE` immediately (`enableOfflineQueue: false`, `maxRetriesPerRequest: 1`). No DB fallback by design: a hold without its TTL would leak blocked seats. |
| **Response cache** (`CacheInterceptor`) | **soft dependency** â€” read/write failures are swallowed and the query falls through to PostgreSQL. |

Other properties worth knowing:

- **Boot never depends on Redis.** The client connects in the background and keeps retrying (`retryStrategy` capped at 5 s), so a developer without Redis still gets the whole API except the hold routes.
- **No `KEYS`.** Enumeration is cursor `SCAN` (`RedisService.getKeys`), so a live server is never blocked.
- **Ordering.** `SET â€¦ NX` gives cross-instance atomicity for a single claim; callers inside one instance are additionally serialised by `src/modules/seats/keyed-mutex.ts` (per-showtime, non-reentrant). `POST /bookings` deliberately keeps Redis **outside** its `$transaction` (read before, release after) â€” see the booking contract Â§4.9/Â§5.3.
- **Invalidation.** `CacheInvalidationService` deletes by namespace (`cache:{namespace}:*`) and is wired to review writes; a failed pass only defers an update until the entry's TTL (â‰¤ 30 min) lapses.
- **Compose file.** `docker-compose.yml` at the repo root (`redis:7-alpine`, named volume, healthcheck) â€” `docker compose up -d`.
