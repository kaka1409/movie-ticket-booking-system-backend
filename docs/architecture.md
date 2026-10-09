# Architecture

Technical overview of the backend — companion material for the project report; day-to-day dev notes live in [`AGENTS.md`](../AGENTS.md).

## 1. Stack & layering

- **NestJS 11** modular monolith, TypeScript, **PostgreSQL + Prisma 7** (`prisma-client` generator, `PrismaPg` driver adapter), JWT auth (`@nestjs/jwt` + `passport`), Swagger, `@nestjs/schedule`.
- Runs on port **8080**, global prefix `/api/v1`.

```
HTTP client (frontend Next.js server actions / apiFetch)
        │
Controller    route binding, DTO metadata, Swagger annotations,
              wraps results in SuccessResponse — no business logic
        │
Service       business rules, transactions, cron jobs, AppException
        │
Repository    Prisma query shaping + row → API mapping
              (movies, cinemas, showtimes, reviews)
        │
Service + PrismaService directly   (auth, users, genres, movie-formats,
              age-ratings, combo, food, seats, bookings, payments)
        │
PrismaService  (@Global module) — PrismaClient over PrismaPg pool
```

> Repository-per-module is applied only where read queries are non-trivial; simpler modules call `PrismaService` from the service. Both follow the same controller → service split.

**Module layout** — one directory per feature under `src/modules/`:

```
<feature>/
├── <feature>.module.ts     # providers (services, guards with deps)
├── <feature>.controller.ts # routes + @ApiTags/@ApiOperation
├── <feature>.service.ts    # business logic
├── <feature>.repository.ts # (read-heavy modules only)
└── dto/                    # class-validator request DTOs
```

**Registered feature modules** (`app.module.ts`): Auth, Users, Movies, Reviews, Showtimes, Cinemas, Genres, MovieFormats, AgeRatings, Combo, Food, Payments, Seats, Bookings — plus `ConfigModule` (global, `.env.local`), `PrismaModule` (global), `ScheduleModule`. Empty placeholders exist for `tickets`, `checkin`, `cast`, `notifications`, `refunds`, `wishlist` (see `AGENTS.md` Step 3 for the plan).

---

## 2. Request lifecycle

```
request
  │  cookie-parser middleware                      (main.ts)
  │  global ValidationPipe { whitelist, transform } (main.ts)
  │     └─ per-param DTO validation → 400 VALIDATION_ERROR
  │  guards — applied per route, NOT globally       (@UseGuards)
  │     ├─ JwtAuthGuard        Bearer JWT
  │     ├─ ReadAuthGuard       Bearer OR refreshToken cookie
  │     └─ OptionalReadAuthGuard  Bearer OR cookie, no failure if absent
  ▼
interceptor (outbound)  TransformInterceptor
  │     SuccessResponse → { data, meta? }  ·  raw value → { data }
  ▼
controller → service → repository / PrismaService
```

**Errors** — any throw flows through the global filters (registered in `main.ts:25`), each covering its own family:

| Filter | Catches | Behaviour |
|---|---|---|
| `PrismaExceptionFilter` | Prisma known errors | `P2002` → `409 CONFLICT`, `P2025` → `404 NOT_FOUND` |
| `HttpExceptionFilter` | `HttpException` (incl. `AppException`) | `AppException` passes through with its explicit `error.code`; everything else maps status → code (`400→VALIDATION_ERROR`, `401→UNAUTHORIZED`, `403→FORBIDDEN`, `404→NOT_FOUND`, `409→CONFLICT`, `500→INTERNAL_SERVER_ERROR`) |

Response shapes: see [`api-contract.md`](api-contract.md) §0 (success/error envelopes).

**Decorators**: `@CurrentUser()` (`src/common/decorators/current-user.ts`, exports the `AuthenticatedUser` shape) reads `req.user` populated by `JwtStrategy.validate` / `ReadAuthGuard`.

> **RBAC**: the `role` claim exists in JWTs but no `@Roles`/roles guard is enforced yet — tracked in the Production Readiness audit (`AGENTS.md`).

---

## 3. Authentication & session flow

```
POST /auth/register
  bcrypt.hash(password, 10) → user row (role USER)

POST /auth/login
  bcrypt.compare ✓ → sign access JWT { sub: userId, role }
                      (expiry JWT_EXPIRES_IN, default 7d)
                    → generate random 64-hex refresh token
                      → refresh_token row (expiresAt = now + REFRESH_TOKEN_EXPIRES_IN, default 30d)
                    → Set-Cookie: refreshToken
                        HttpOnly · Secure · SameSite=Strict · Path=/ · Max-Age=30d
  body → { accessToken, user }   (refresh token never in the body)

POST /auth/refresh               ← cookie only
  DB lookup → checks: exists · revoked = false · expiresAt > now
  → revoke old row (rotation) → new access JWT + new refresh row + rotated cookie

POST /auth/logout
  revoke DB row if cookie present → clear cookie → { message }

GET  /api/v1/user etc.            ← Authorization: Bearer <accessToken>
  JwtAuthGuard → passport-jwt → JwtStrategy.validate
  → req.user { id, role, fullname, email }

GET  /api/v1/bookings/:id         ← Bearer OR refreshToken cookie
  ReadAuthGuard — the frontend keeps access tokens in RAM only,
  so server components (status pages) forward cookies instead;
  cookie path = DB lookup (revoked/expiresAt), not a JWT signature check
```

Cron: `cleanupExpiredRefreshTokens()` deletes expired rows **daily at 02:00**.

Frontend contract (see FE `AGENTS.md`): access token lives in React state (RAM) only; the cookie is managed by FE server actions; a mid-session `401` dispatches `UNAUTHORIZED_EVENT` → clear state → redirect to login.

Known gaps (audit): refresh tokens stored **plaintext** in DB; `REFRESH_TOKEN_SECRET` env is dead config (cookie is opaque random, not a JWT).

---

## 4. Module dependency order

```
common/ (decorators, guards, filters, interceptors, response, constants)
   └─ auth ─ users ─ reviews          (identity & profile)
   └─ movies ─ genres / formats / age-ratings   (catalog)
   └─ cinemas ─ showtimes             (venue & schedule)
   └─ seats ─ combo ─ food ─ bookings ─ payments   (booking flow)
```

Read the booking flow's concurrency/transaction design in [`booking-api-contract.md`](booking-api-contract.md) §3/§5 — it is the only part of the system with interactive transactions (`$transaction`) and uniqueness-driven concurrency control.

---

## 5. Background jobs

`ScheduleModule.forRoot()`; jobs live inside their feature services:

| Job | Schedule | What it does |
|---|---|---|
| `BookingsService.cleanupExpired` | every minute | 1) delete stale soft holds (`seat_reservation` with `booking_id IS NULL` and `expires_at <= now`) 2) flip `pending` bookings past `expires_at` → `expired` and their `pending` payments → `failed` (batched `$transaction`) 3) free their seat reservations |
| `AuthService.cleanupExpiredRefreshTokens` | daily 02:00 | delete expired `refresh_token` rows |

Both flows have lazy in-request cleanup as a safety net when the cron lags (booking contract §5.3).

---

## 6. Configuration

- `ConfigModule` (global) loads **`.env.local`** (gitignored; `.env.example` is the committed template).
- `prisma7.config.ts` reads `DATABASE_URL` via `env()` for migrations.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `8080` |
| `DATABASE_URL` | PostgreSQL connection string | — |
| `JWT_SECRET` | access-token signing key | — |
| `JWT_EXPIRES_IN` | access-token TTL | `7d` |
| `REFRESH_TOKEN_SECRET` | *dead config* (see §3) | — |
| `REFRESH_TOKEN_EXPIRES_IN` | refresh-cookie/DB TTL | `30d` |

- **CORS**: `origin: ['http://localhost:3000']`, `credentials: true` (frontend dev server).
- **Swagger**: UI at `http://localhost:8080/docs` (bearer scheme `JWT-auth`; response shapes documented in [`api-contract.md`](api-contract.md), not in Swagger).
- Env values are **not validated** at boot and Swagger is always on — both flagged `[now]` in the Production Readiness audit.
