# AGENTS.md

## Commands

```bash
pnpm dev              # start dev server (port 8080)
pnpm build            # production build
pnpm start:prod       # production server
pnpm lint             # ESLint
pnpm test             # Jest unit tests
pnpm test:e2e         # End-to-end tests
pnpm prisma generate  # regenerate Prisma client
pnpm prisma migrate dev --name <name>  # create migration
pnpm prisma db seed   # run seed data
pnpm prisma studio    # open Prisma Studio GUI
```

## Architecture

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
│   ├── decorators/            # @CurrentUser(), @Roles()
│   ├── filters/               # HttpExceptionFilter
│   ├── guards/                # JwtAuthGuard, RolesGuard
│   ├── interceptors/          # TransformInterceptor
│   └── utils/                 # Shared helpers
├── config/
│   └── configuration.ts       # Environment variable config
├── database/
│   └── prisma/                # PrismaModule (@Global), PrismaService
│       ├── prisma.module.ts
│       └── prisma.service.ts
├── integrations/              # Third-party service integrations
│   ├── email/
│   ├── momo/
│   ├── qr/
│   └── vnpay/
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
```

Convention: `.env.example` (committed, template) and `.env.local` (gitignored, actual values).

## Prisma

- Schema file: `prisma/schema.prisma`
- Prisma config: `prisma7.config.ts` (contains `datasource.url` + seed command)
- Generator provider: `prisma-client` (NOT `prisma-client-js`)
- Generated client output: `src/generated/prisma`
- Seed config: in `prisma7.config.ts` under `migrations.seed` (NOT in `package.json`)
- Seed script: `prisma/seed.ts`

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

2. **Seed config in `prisma7.config.ts`** — NOT in `package.json`:
   ```typescript
   // prisma7.config.ts
   export default defineConfig({
     migrations: {
       seed: "pnpm exec ts-node --compiler-options {\"module\":\"CommonJS\"} prisma/seed.ts",
     },
   });
   ```

3. **`npx` broken on Windows** — Use `pnpm exec` instead of `npx` for seed command.

4. **Generator provider** — Use `provider = "prisma-client"` (not `prisma-client-js`).

5. **`url` removed from schema** — Database URL is configured in `prisma7.config.ts` via `datasource.url`, not in `schema.prisma`.

## Key Conventions

- Global prefix: All API routes use `/api/v1/` prefix
- DTO validation: All request bodies validated with class-validator decorators
- Auth: JWT token in `Authorization: Bearer <token>` header
- Roles: role field on User model — `USER` or `ADMIN`
- Module pattern: Each feature has `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/`
- Global PrismaModule: PrismaService available in all modules without importing

## Frontend Integration

- Frontend source: `../movie-ticket-booking-system-frontend/`
- Frontend `libs/api.ts` uses `BACKEND_URL ?? "http://localhost:8080"`
- Frontend has commented-out `apiFetch()` calls showing expected endpoints
- All API responses must match frontend TypeScript types in `features/*/types.ts`

## API Endpoints (Planned)

| Module | Endpoints |
|--------|-----------|
| Auth | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/profile` |
| Movies | `GET /api/v1/movies`, `GET /api/v1/movies/:slug`, `GET /api/v1/movies/featured` |
| Cinemas | `GET /api/v1/cinemas` |
| Showtimes | `GET /api/v1/showtimes` |
| Seats | `GET /api/v1/seats`, `GET /api/v1/seats/prices` |
| Combo | `GET /api/v1/combos` |
| Food | `GET /api/v1/food-items`, `GET /api/v1/food-categories` |
| Bookings | `POST /api/v1/bookings`, `GET /api/v1/bookings/:id` |
| Tickets | `GET /api/v1/tickets/upcoming`, `GET /api/v1/tickets/past`, `GET /api/v1/tickets/:id` |
| Tickets Transfer | `POST /api/v1/tickets/:id/transfer`, `DELETE /api/v1/tickets/:id/transfer` |
| Tickets Modify | `GET /api/v1/tickets/:id/eligible-showtimes`, `PATCH /api/v1/tickets/:id/modify` |
| Tickets Cancel | `POST /api/v1/tickets/:id/cancel` |
| Check-in | `POST /api/v1/checkin` |
| Payments | `POST /api/v1/payments/:bookingId/pay` |
| Reviews | `GET /api/v1/reviews/filters` |
| Wishlist | `GET /api/v1/wishlist`, `POST /api/v1/wishlist/:movieId`, `DELETE /api/v1/wishlist/:movieId` |
| Notifications | `GET /api/v1/notifications` |

---

# Implementation Progress

## Step 1: DB Connection ✅ COMPLETED

- [x] Fix PrismaService to use `@prisma/client` + `PrismaPg` adapter
- [x] Create PostgreSQL database `movie_booking`
- [x] Fill `DATABASE_URL` in `.env.local`
- [x] Run `pnpm prisma migrate dev --name init` — 21 tables created
- [x] Verify with `pnpm prisma studio`

## Step 2: Seed Data ✅ COMPLETED

- [x] Add seed config to `prisma7.config.ts` (`migrations.seed`)
- [x] Create `prisma/seed.ts` orchestrator with `PrismaPg` adapter
- [x] Create `prisma/seeds/*.ts` (11 seed files)
- [x] Run `pnpm prisma db seed` — all data seeded

### Seed Files

```
prisma/
├── seed.ts                 # Orchestrator — PrismaPg adapter, imports + runs all seeds
├── seeds/
│   ├── users.ts            # 1 admin + 2 users (bcrypt hashed)
│   ├── genres.ts           # 8 genres (match frontend constants)
│   ├── cast.ts             # 12 cast members + CAST_MAP
│   ├── movies.ts           # 12 movies (7 now_showing + 5 coming_soon)
│   ├── cinemas.ts          # 6 cinemas + rooms
│   ├── seat-types.ts       # Standard (90k), VIP (140k), SweetBox (280k)
│   ├── room-seat-config.ts # Config + seats per room
│   ├── showtimes.ts        # 25 showtimes across cinemas
│   ├── combos.ts           # 4 combos
│   └── food-items.ts       # 8 food items
```

### Seed Data Summary

| Table | Count | Notes |
|-------|-------|-------|
| users | 3 | 1 admin + 2 regular users |
| genres | 8 | Action, Adventure, Comedy, Drama, Horror, Romance, Sci-Fi, Thriller |
| cast_members | 12 | From frontend mock |
| movies | 12 | 7 now_showing + 5 coming_soon (match frontend mock) |
| cinemas | 6 | Thu Duc, Go Vap, Quan 1, Tan Binh, Binh Tan, Ha Noi |
| rooms | 30 | 4-6 screens per cinema |
| seat_types | 3 | Standard 90k, VIP 140k, SweetBox 280k |
| seats | 2640 | 10 rows (A-J) x 10 cols per room |
| showtimes | 25 | Across all cinemas and movies |
| combos | 4 | Couple's Combo, Family Pack, Solo Snack, Kid's Box |
| food_items | 8 | Popcorn (3), Drinks (3), Candy (2) |

## Step 3: Code Modules — PENDING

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

### 3.1 Common Utilities

```
src/common/
├── decorators/
│   ├── current-user.ts          # @CurrentUser() param decorator — extract user from JWT
│   └── roles.ts                 # @Roles('ADMIN') — role check decorator
├── guards/
│   ├── jwt-auth.guard.ts        # Global JWT validation
│   └── roles.guard.ts           # Check user role from @Roles metadata
├── filters/
│   └── http-exception.filter.ts # Uniform error response: { statusCode, message, error }
└── interceptors/
    └── transform.interceptor.ts # Wrap response: { data: ... }
```

### 3.2 Auth Module

```
src/modules/auth/
├── auth.module.ts               # ConfigModule, JwtModule.registerAsync, PassportModule
├── auth.controller.ts           # POST register, POST login, GET profile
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
| POST | `/api/v1/auth/register` | No | Register new user, returns JWT |
| POST | `/api/v1/auth/login` | No | Login, returns JWT |
| GET | `/api/v1/auth/profile` | JWT | Get current user profile |

### 3.3 Movies Module

```
src/modules/movies/
├── movies.module.ts
├── movies.controller.ts         # GET /, GET /:slug, GET /featured
├── movies.service.ts            # findAll (filterable), findBySlug (with genres + cast), findFeatured
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/movies` | No | List movies (query: status, genres, rating, format, ageRating) |
| GET | `/api/v1/movies/:slug` | No | Movie detail (includes genres, cast members) |
| GET | `/api/v1/movies/featured` | No | Featured movies (isFeatured + label + description + full movie data) |

### 3.4 Cinemas Module

```
src/modules/cinemas/
├── cinemas.module.ts
├── cinemas.controller.ts        # GET /
├── cinemas.service.ts           # findAll (includes rooms)
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/cinemas` | No | List cinemas with rooms |

### 3.5 Showtimes Module

```
src/modules/showtimes/
├── showtimes.module.ts
├── showtimes.controller.ts      # GET /
├── showtimes.service.ts         # findByMovie, findByCinema+Date
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/showtimes` | No | List showtimes (query: movieId, date, cinemaId) |

### 3.6 Seats Module

```
src/modules/seats/
├── seats.module.ts
├── seats.controller.ts          # GET /, GET /prices
├── seats.service.ts             # findByShowtime (seat map with status), getPrices
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/seats` | No | Seat map for showtime (rows → segments → seats with idle/occupied status) |
| GET | `/api/v1/seats/prices` | No | Seat prices by type (standard, vip, sweetbox) |

### 3.7 Combo Module

```
src/modules/combo/
├── combo.module.ts
├── combo.controller.ts          # GET /
├── combo.service.ts             # findAll
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/combos` | No | List combos |

### 3.8 Food Module

```
src/modules/food/
├── food.module.ts
├── food.controller.ts           # GET /items, GET /categories
├── food.service.ts              # findItems, findCategories
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/food-items` | No | List food items (query: category) |
| GET | `/api/v1/food-categories` | No | List food categories with labels |

### 3.9 Bookings Module

```
src/modules/bookings/
├── bookings.module.ts
├── bookings.controller.ts       # POST /, GET /:id
├── bookings.service.ts          # create, findById, findByUser
├── dto/
│   └── create-booking.dto.ts    # showtimeId, seatIds, combos?, foodItems?
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/bookings` | JWT | Create booking (showtimeId, seatIds, comboIds, foodItems) |
| GET | `/api/v1/bookings/:id` | JWT | Get booking detail |

### 3.10 Payments Module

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
| POST | `/api/v1/payments/:bookingId/pay` | JWT | Process payment (simulate success/fail) |

### 3.11 Tickets Module

```
src/modules/tickets/
├── tickets.module.ts
├── tickets.controller.ts        # GET /upcoming, GET /past, GET /:id, etc.
├── tickets.service.ts           # findUpcoming, findPast, findById, generateQrToken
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

### 3.12 Check-in Module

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

### 3.13 Reviews Module

```
src/modules/reviews/
├── reviews.module.ts
├── reviews.controller.ts        # GET /filters
├── reviews.service.ts           # findFilters
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/reviews/filters` | No | List review filter options (recent, highest, lowest) |

### 3.14 Wishlist Module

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

### 3.15 Notifications Module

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
