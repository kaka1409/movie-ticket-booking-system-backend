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

- Deep dive: [`docs/architecture.md`](docs/architecture.md) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â layering, request lifecycle, auth flows, background jobs, config
- NestJS 11 + TypeScript ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â modular architecture under `src/modules/`
- Port: 8080 (matches frontend BACKEND_URL)
- Global prefix: `/api/v1` (all routes prefixed automatically)
- Validation: class-validator + class-transformer with `ValidationPipe({ whitelist: true, transform: true })`
- CORS: enabled (for frontend dev server)

## Project Structure

```
src/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ main.ts                    # Bootstrap: prefix, CORS, helmet, body limit, guards/filters, Swagger, log levels
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ app.module.ts              # Root module ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â throttler, global guards, Prisma, Redis, domain modules
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ common/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cache/                 # CacheModule + CacheInvalidationService (delete-by-prefix)
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ constants/             # App constants (booking TTLs, error codes, payment methods)
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ decorators/            # @CurrentUser(), @Roles(), @Public(), @Cache(ttl, prefix)
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ filters/               # HttpExceptionFilter, PrismaExceptionFilter, UnknownExceptionFilter
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ guards/                # GlobalAuthGuard, RolesGuard
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ interceptors/          # TransformInterceptor, CacheInterceptor
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ middlewares/           # RequestIdMiddleware, AccessLogMiddleware
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ pipes/                 # Validation pipes
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ response/              # SuccessResponse wrapper, AppException
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ utils/                 # duration, seat-label, token-hash (+ specs)
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ config/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ env.validation.ts      # zod schema ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â boot fails fast on an invalid env
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ database/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ prisma/                # PrismaModule (@Global), PrismaService
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡       ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ prisma.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡       ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ prisma.service.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ generated/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ prisma/                # Prisma client (generated, committed)
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ integrations/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ redis/                 # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ RedisService + RedisModule ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â seat holds + response cache
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ email/  momo/  qr/  vnpay/   # planned (empty)
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ modules/
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ auth/                  # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ register, login, logout, refresh (cookie flow)
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ users/                 # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ get/update current user profile
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ movies/                # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ list with filters, detail by slug
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ genres/                # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ genre filter options
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ movie-formats/         # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ movie format filter options
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ age-ratings/           # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ age rating filter options
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cinemas/               # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ list + detail
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ showtimes/             # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ list by movie/date, dates, detail
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ reviews/               # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ CRUD + filter options
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ bookings/              # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ create + detail + expiry cron
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ combo/                 # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ list
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ food/                  # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ items + categories
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ payments/              # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ methods catalog + simulated pay
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ seats/                 # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ seat map + seat holds
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ health/                # ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ GET /health (Terminus: database + redis)
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cast/                  # ÃƒÂ¢Ã‚Â¬Ã…â€œ planned (empty)
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ notifications/         # ÃƒÂ¢Ã‚Â¬Ã…â€œ planned (empty)
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ refunds/               # ÃƒÂ¢Ã‚Â¬Ã…â€œ planned (empty)
    ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ tickets/               # ÃƒÂ¢Ã‚Â¬Ã…â€œ planned (empty)
```

> `cast/`, `notifications/`, `refunds/` and `tickets/` are empty placeholders. In `integrations/`, only `redis/` is implemented ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â `email/`, `momo/`, `qr/` and `vnpay/` are planned.

## Tech Stack

- Framework: NestJS 11
- Database: PostgreSQL 18 (`postgres:18-alpine` container from `docker-compose.dev.yml` (host ports 9000 PG / 9001 Redis so native services can stay on, volumes `pg-data`/`redis-data`); prod = `docker-compose.prod.yml` (api + nginx, no published DB ports) the native Windows PG service stays off — container binds `127.0.0.1:5432`, so dev `DATABASE_URL` uses `localhost:9000`)
- ORM: Prisma 7 (`prisma-client` provider)
- Cache / holds store: Redis 7 (`ioredis`) via `RedisService` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â local instance from `docker-compose.yml`
- Health: `@nestjs/terminus` 12 (`GET /health` ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ `database` + `redis`)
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
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
```

Convention: `.env.example` (committed, template) and `.env.local` (gitignored, actual values). Postgres container credentials live in `.env.local` (gitignored, filled in by hand — placeholders only in `.env.example`) and must match the user/database in `DATABASE_URL`; compose fails fast when they are missing. Never commit real secrets. Every variable is validated at boot by `env.validation.ts` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â a missing/invalid one fails startup instead of surfacing later.

## Prisma

- Schema file: `prisma/schema.prisma`
- Prisma config: `prisma7.config.ts` (contains `datasource.url` + migrations path)
- Generator provider: `prisma-client` (NOT `prisma-client-js`)
- Generated client output: `src/generated/prisma`
- Data: seed scripts removed (2026-10-05) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â data lives in the DB; full pg_dump (plain SQL) at `prisma/sql/backup.sql` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â restore with `psql -f` ([`docs/demo-runbook.md`](docs/demo-runbook.md) Ãƒâ€šÃ‚Â§3); pgAdmin Query Tool cannot run it (`\restrict` meta-commands)

## Prisma 7 Gotchas

> Prisma 7 has breaking changes from Prisma 5/6. Keep these in mind.

1. **Driver adapter required** ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â `PrismaClient` cannot connect without an adapter. Always use:
   ```typescript
   import { PrismaClient } from '@prisma/client';
   import { PrismaPg } from '@prisma/adapter-pg';
   import { Pool } from 'pg';

   const pool = new Pool({ connectionString: process.env.DATABASE_URL });
   const adapter = new PrismaPg(pool);
   const prisma = new PrismaClient({ adapter });
   ```

2. **`npx` broken on Windows** ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Use `pnpm exec` instead of `npx` in scripts and one-off commands.

3. **Generator provider** ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Use `provider = "prisma-client"` (not `prisma-client-js`).

4. **`url` removed from schema** ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Database URL is configured in `prisma7.config.ts` via `datasource.url`, not in `schema.prisma`.

## Key Conventions

- Global prefix: All API routes use `/api/v1/` prefix
- DTO validation: All request bodies validated with class-validator decorators
- Auth: access token returned by login/refresh and sent as `Authorization: Bearer <token>`; refresh token in httpOnly cookie `refreshToken` (secure + env-driven sameSite: `strict` same-site dev, `none` for cross-site prod), rotated on refresh, cleared on logout
- Roles: role field on User model ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â `USER` or `ADMIN`
- Module pattern: Each feature has `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/`
- Response shaping: flat Prisma rows map through zod `*.response.schema.ts` in `<domain>/dto/` (`.parse`, never hand literals in services); aggregate/derived shapes (booking/ticket detail, seat map, grouped lists) stay pure functions in `*.mapper.ts`
- Localization: catalog reads take `?lang=en|vn` (`LangQueryDto`, default `en`, unknown → 400); translatable content in nullable `*_vi` columns with `pickLocaleText` fallback (`requested → other → canonical`); codes/enums/titles stay canonical — see `docs/api-contract.md` §0. The `genres` filter on `GET /movies` matches `name` OR `nameVi` so VN filter labels work
- Global PrismaModule: PrismaService available in all modules without importing

## Frontend Integration

- Frontend source: `../movie-ticket-booking-system-frontend/`
- Frontend `libs/api.ts` uses `BACKEND_URL ?? "http://localhost:8080"`
- Frontend is fully implemented ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â `libs/api.ts` (`apiFetch`) plus `features/*/api.ts` + `action.ts` server actions; treat frontend types as the source of truth for responses
- All API responses must match frontend TypeScript types in `features/*/types.ts`

## API Endpoints

> Authoritative HTTP surface: [`docs/api-contract.md`](docs/api-contract.md) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â envelopes, auth modes, validation, per-endpoint request/response.
> **Maintenance rule:** adding or changing an endpoint ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ update `docs/api-contract.md` and the README endpoint table in the same commit.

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
| Seats | `GET /api/v1/seats?showtimeId=` (seat map; prices + maxSeats + holdTTL embedded ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â contract Ãƒâ€šÃ‚Â§4.1) |
| Seat holds | `PUT /api/v1/seat-holds`, `GET /api/v1/seat-holds?showtimeId=`, `DELETE /api/v1/seat-holds?showtimeId=` |
| Combo | `GET /api/v1/combos` |
| Food | `GET /api/v1/food-items`, `GET /api/v1/food-categories` |
| Bookings | `POST /api/v1/bookings`, `GET /api/v1/bookings/:id` (Bearer **or** refresh cookie) |
| Payments | `GET /api/v1/payment-methods`, `POST /api/v1/payments/:bookingId/pay` |
| Health | `GET /api/v1/health` (public Terminus probe: `database` + `redis`) |

> `GET /formats` and `GET /age-ratings` return empty arrays ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â the `format`/`age_rating` lookup tables have no rows yet.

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

> **Booking-flow contract**: [`docs/booking-api-contract.md`](docs/booking-api-contract.md) is the authoritative spec for the implemented Seats / Seat holds / Combo / Food / Bookings / Payments modules ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â schema (`SeatReservation`, booking contact + `expiresAt`, `Payment.reason`), auth modes (Bearer **or** refresh cookie for `GET /bookings/:id`), concurrency/transaction design, error codes, and FE impact.

---

# Implementation Progress

## Step 1: DB Connection ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ COMPLETED

- [x] Fix PrismaService to use `@prisma/client` + `PrismaPg` adapter
- [x] Create PostgreSQL database `movie_booking`
- [x] Fill `DATABASE_URL` in `.env.local`
- [x] Run `pnpm prisma migrate dev --name init` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â 24 tables created
- [x] Verify with `pnpm prisma studio`

## Step 2: Database Data ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ COMPLETED (seed removed)

> Seed scripts (`prisma/seed.ts`, `prisma/seeds/*.ts`, `migrations.seed` config, `db:seed` script) were **removed 2026-10-05** ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â do not recreate them; data is managed via SQL.

- **Backup**: `prisma/sql/backup.sql` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â full pg_dump (schema + data, pg_dump 18.6, snapshot 2026-10-05)
- **Restore**: drop schema first (`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`), then `psql -U postgres -d <db> -f prisma\sql\backup.sql` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â full steps + expected counts: [`docs/demo-runbook.md`](docs/demo-runbook.md) Ãƒâ€šÃ‚Â§3 (plain-SQL dump contains `\restrict` meta-commands, so pgAdmin Query Tool fails)
- **Demo data edits**: one-off SQL scripts live in `prisma/sql/` and are run manually in pgAdmin Query Tool

## Step 3: Code Modules ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â IN PROGRESS (15/19 module dirs implemented)

### Module Dependency Order

```
Common utilities (decorators, guards, filters)
  ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ Auth (1) ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ Movies (2) ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ Cinemas (3) ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ Showtimes (4)
                                                ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬Å“
Bookings (8) ÃƒÂ¢Ã¢â‚¬Â Ã‚Â Seats (5) ÃƒÂ¢Ã¢â‚¬Â Ã‚Â Combo (6) ÃƒÂ¢Ã¢â‚¬Â Ã‚Â Food (7)
     ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬Å“
Payments (9) ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ Tickets (10) ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ Check-in (11)
                     ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬Å“
              Reviews (12) ÃƒÂ¢Ã¢â‚¬Â Ã‚Â Wishlist (13) ÃƒÂ¢Ã¢â‚¬Â Ã‚Â Notifications (14)
```

### 3.1 Common Utilities ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦

```
src/common/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cache/                     # CacheModule, CacheInvalidationService
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ constants/                 # App constants
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ decorators/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ current-user.ts          # @CurrentUser() param decorator ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â extract user from JWT
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ roles.ts                 # @Roles('ADMIN') ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â role check decorator
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ public.ts                # @Public() ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â opt a route out of the global auth guard
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cache.decorator.ts       # @Cache(ttl, prefix) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â marks a route as cacheable
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ filters/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ http-exception.filter.ts # Uniform error envelope + status ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ code map
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ prisma-exception.filter.ts # P2002 ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 409, P2025 ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 404
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ unknown-exception.filter.ts # Catch-all 500 + logging
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ guards/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ global-auth.guard.ts     # Deny-by-default JWT validation (APP_GUARD)
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ roles.guard.ts           # Checks @Roles() metadata (APP_GUARD)
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ interceptors/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ transform.interceptor.ts # Wrap response: { data: ... }
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cache.interceptor.ts     # Read-through response cache for @Cache routes
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ middlewares/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ request-id.middleware.ts  # Correlation id on every request
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ access-log.middleware.ts  # One line per request (registered first in main.ts)
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ pipes/                       # Validation pipes
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ response/                    # SuccessResponse wrapper, AppException
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ utils/                       # duration, seat-label, token-hash
```

### 3.2 Auth Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦

```
src/modules/auth/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ auth.module.ts               # ConfigModule, JwtModule.registerAsync, PassportModule
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ auth.controller.ts           # POST register, login, logout, refresh (httpOnly cookie)
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ auth.service.ts              # register, login, logout, rotateRefreshToken (refresh rotation + reuse detection)
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ dto/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ register.dto.ts          # email, password, name, phone
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ login.dto.ts             # email, password
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ guards/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ jwt-auth.guard.ts        # Extends AuthGuard('jwt')
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ roles.guard.ts           # Checks @Roles() metadata
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ strategies/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ jwt.strategy.ts          # Extract + verify JWT from Bearer token
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ decorators/
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ current-user.ts          # @CurrentUser() ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â custom param decorator
    ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ roles.ts                 # @Roles() ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â SetMetadata wrapper
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/auth/register` | No | Register ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â returns accessToken + user |
| POST | `/api/v1/auth/login` | No | Login ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â returns accessToken + user, sets httpOnly `refreshToken` cookie |
| POST | `/api/v1/auth/refresh` | No | Rotate refresh cookie ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ new accessToken + user |
| POST | `/api/v1/auth/logout` | No | Revoke refresh token, clear cookie |

### 3.3 Movies Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦

```
src/modules/movies/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ movies.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ movies.controller.ts         # GET / (filters incl. featured=true), GET /:slug
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ movies.service.ts            # getMoviesByFilter (filterable), getMovieBySlug (with genres + cast)
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/movies` | No | List movies (query: status, search, genres, rating, durationMin, durationMax, format, ageRating, releaseFrom, releaseTo, featured, page, limit) |
| GET | `/api/v1/movies/:slug` | No | Movie detail (includes genres, cast members) |
| GET | `/api/v1/genres` | No | List active genres (movie filter options) |
| GET | `/api/v1/formats` | No | List active showtime formats (movie filter options ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â empty until seeded) |
| GET | `/api/v1/age-ratings` | No | List active age ratings (movie filter options ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â empty until seeded) |

> **Known debt**: `format` and `age_rating` are standalone lookup tables ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â `showtime.format` and
> `movie.age_rating` are still plain strings. The FK migration + seed refactor is deliberately
> deferred to the admin CRUD phase (movies/showtimes currently have no write endpoints).
> Until then, validate values at the service layer when admin write routes are added.
> The two lookup tables also have **no seed data yet**, so `GET /formats` and `GET /age-ratings`
> return empty arrays.

### 3.4 Cinemas Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦

```
src/modules/cinemas/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cinemas.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cinemas.controller.ts        # GET /, GET /:id
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cinemas.service.ts           # getAllCinemas (rooms + roomCount), getCinemaById
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cinemas.repository.ts        # Prisma queries (getCinemas, getCinemaById)
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/cinemas` | No | List cinemas with rooms |
| GET | `/api/v1/cinemas/:id` | No | Cinema detail by ID (with rooms) |

### 3.5 Showtimes Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦

```
src/modules/showtimes/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ showtimes.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ showtimes.controller.ts      # GET /, GET /dates, GET /:id
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ showtimes.service.ts         # getShowtimesGroupedByCinema, getAvailableDatesByMovieSlug, getShowtimeById
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ showtimes.repository.ts      # slug lookup, cinema filter, distinct dates
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ dto/
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ get-showtimes.dto.ts     # movieSlug, date, cinemaId?
    ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ get-showtime-dates.dto.ts # movieSlug
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/showtimes` | No | Showtimes for a movie + date, grouped by cinema (query: movieSlug, date, cinemaId) |
| GET | `/api/v1/showtimes/dates` | No | Available showtime dates for a movie (query: movieSlug) |
| GET | `/api/v1/showtimes/:id` | No | Showtime detail by ID |

### 3.6 Seats Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ IMPLEMENTED

```
src/modules/seats/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ seats.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ seats.controller.ts          # GET / (seat map for showtime)
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ seats.service.ts             # findByShowtime (rows ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ segments ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ cells, own-hold exclusion)
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ seat-holds.controller.ts     # PUT / GET / DELETE /seat-holds
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ seat-holds.service.ts        # Redis-backed soft hold (SET NX + KeyedMutex, 600 s TTL)
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ keyed-mutex.ts               # Per-key async mutex (SeatHoldsService only)
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ keyed-mutex.spec.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ dto/
    ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ seat-holds.dto.ts        # showtimeId, seatIds
```

> Seat **holds** live in Redis (`seat:{showtimeId}:{seatId}` ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ `userId`, TTL 600 s) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â see [`docs/booking-api-contract.md`](docs/booking-api-contract.md) Ãƒâ€šÃ‚Â§3.2. Redis down ÃƒÂ¢Ã¢â‚¬Â¡Ã¢â‚¬â„¢ every `/seat-holds*` call fails fast with 503 `SERVICE_UNAVAILABLE` (no DB fallback); the seat **map** (`GET /seats`) degrades gracefully.

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/seats` | No | Seat map for showtime (rows ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ segments ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ seats with idle/occupied status; `seatPrices`, `maxSeatsPerBooking`, `holdTtlSeconds` embedded ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â contract Ãƒâ€šÃ‚Â§4.1) |

### 3.7 Combo Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ IMPLEMENTED

```
src/modules/combo/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ combo.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ combo.controller.ts          # GET /
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ combo.service.ts             # getAllCombos
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/combos` | No | List combos |

### 3.8 Food Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ IMPLEMENTED

```
src/modules/food/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ food.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ food.controller.ts           # GET /items, GET /categories
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ food.service.ts              # getAllFoodItems, getAllFoodCategories
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/food-items` | No | List food items (query: category) |
| GET | `/api/v1/food-categories` | No | List food categories with labels |

### 3.9 Bookings Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ IMPLEMENTED

```
src/modules/bookings/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ bookings.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ bookings.controller.ts       # POST /, GET /:id
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ bookings.service.ts          # createBooking, getBookingDetail, expireOverduePendingBookings
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ dto/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ create-booking.dto.ts    # showtimeId, seatIds, combos?, foodItems?
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/bookings` | JWT | Create booking (showtimeId, seatIds, contact, combos?, foods?, paymentMethod) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â single transaction, server pricing ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â contract Ãƒâ€šÃ‚Â§4.9 |
| GET | `/api/v1/bookings/:id` | JWT **or** refresh cookie | Booking detail (contract Ãƒâ€šÃ‚Â§4.11) |
| PUT / GET / DELETE | `/api/v1/seat-holds` | JWT | Soft seat hold upsert / read / release with TTL (contract Ãƒâ€šÃ‚Â§4.6ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“4.8) |

### 3.10 Payments Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦ IMPLEMENTED

```
src/modules/payments/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ payments.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ payments.controller.ts       # POST /:bookingId/pay
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ payments.service.ts          # processPayment (simulate), createPaymentRecord
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ dto/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ pay.dto.ts               # method: 'vnpay' | 'momo'
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/payment-methods` | No | Static catalog (`vnpay`, `momo`) ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â contract Ãƒâ€šÃ‚Â§4.5 |
| POST | `/api/v1/payments/:bookingId/pay` | JWT | Process payment (server simulation, contract Ãƒâ€šÃ‚Â§4.10) |

### 3.11 Tickets Module ÃƒÂ¢Ã‚Â¬Ã…â€œ PLANNED (dir empty)

```
src/modules/tickets/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ tickets.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ tickets.controller.ts        # GET /upcoming, GET /past, GET /:id, etc.
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ tickets.service.ts           # getUpcomingTickets, getPastTickets, getTicketById, generateQrToken
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ dto/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ transfer.dto.ts          # recipient, seats, transferSnacks
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ modify.dto.ts            # modificationType, newShowtime?, newSeats?
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ cancel.dto.ts            # (empty ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â just confirmation)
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

### 3.12 Check-in Module ÃƒÂ¢Ã‚Â¬Ã…â€œ PLANNED (not created)

```
src/modules/checkin/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ checkin.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ checkin.controller.ts        # POST /
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ checkin.service.ts           # verifyToken (JWT), markBookingUsed
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ dto/
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬Å¡   ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ checkin.dto.ts           # { token: string }
```

**QR Token Design:**
- JWT payload: `{ sub: bookingId, iat, exp }`
- `exp` = showtime end time (date + endTime)
- Secret: `JWT_SECRET` from env
- Frontend renders QR: `https://primseat.com/checkin?token={jwt}`

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/v1/checkin` | No | Scanner sends token ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ verify ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ mark booking as "used" ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ return ticket info |

**Error Cases:**
| Case | Status | Message |
|------|--------|---------|
| Token expired | 401 | QR code has expired |
| Token invalid | 401 | Invalid QR code |
| Booking not found | 404 | Booking not found |
| Already checked in | 409 | Ticket already checked in |
| Booking cancelled | 403 | Ticket is no longer valid |

### 3.13 Reviews Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦

```
src/modules/reviews/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ reviews.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ reviews.controller.ts        # GET /, GET /filters, POST /, PATCH /:reviewId, DELETE /:reviewId
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ reviews.service.ts           # CRUD + filters + rating summary
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ reviews.repository.ts        # Prisma queries (countByMovie, getRatingSummary, ...)
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ dto/
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ get-reviews.dto.ts       # movieSlug, sort, pagination
    ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ create-review.dto.ts     # movieSlug, rating, comment
    ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ update-review.dto.ts     # rating?, comment?
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/reviews` | No | Paginated reviews for a movie + rating summary (query: movieSlug, sort, pagination) |
| GET | `/api/v1/reviews/filters` | No | List review filter options (recent, highest, lowest) |
| POST | `/api/v1/reviews` | JWT | Create review (movieSlug, rating, comment) |
| PATCH | `/api/v1/reviews/:reviewId` | JWT | Update own review |
| DELETE | `/api/v1/reviews/:reviewId` | JWT | Delete own review |

### 3.14 Wishlist Module ÃƒÂ¢Ã‚Â¬Ã…â€œ PLANNED (not created)

```
src/modules/wishlist/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ wishlist.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ wishlist.controller.ts       # GET /, POST /:movieId, DELETE /:movieId
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ wishlist.service.ts          # findUserWishlist, add, remove
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/wishlist` | JWT | Get current user's wishlist (movie IDs[]) |
| POST | `/api/v1/wishlist/:movieId` | JWT | Add movie to wishlist |
| DELETE | `/api/v1/wishlist/:movieId` | JWT | Remove movie from wishlist |

### 3.15 Notifications Module ÃƒÂ¢Ã‚Â¬Ã…â€œ PLANNED (dir empty)

```
src/modules/notifications/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ notifications.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ notifications.controller.ts  # GET /
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ notifications.service.ts     # findByUser
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/notifications` | JWT | List notifications for current user |

### 3.16 Users Module ÃƒÂ¢Ã…â€œÃ¢â‚¬Â¦

```
src/modules/users/
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ users.module.ts
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ users.controller.ts          # GET /, PATCH / (JwtAuthGuard, prefix "user")
ÃƒÂ¢Ã¢â‚¬ÂÃ…â€œÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ users.service.ts             # getUserById, updateUserById
ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ dto/
    ÃƒÂ¢Ã¢â‚¬ÂÃ¢â‚¬ÂÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ update-user.dto.ts
```

**Endpoints:**
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/user` | JWT | Get current user profile |
| PATCH | `/api/v1/user` | JWT | Update current user profile |

## Step 4: Production Readiness ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â PENDING

> **Audit: 2026-10-02, re-checked 2026-10-10** ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â ticks reflect actual code state (34/61).
> Tags: `[now]` = do now, low effort Ãƒâ€šÃ‚Â· `[blocked]` = waiting on modules not yet written Ãƒâ€šÃ‚Â· `[before deploy]` = before deploy/demo Ãƒâ€šÃ‚Â· `[prod only]` = real production only

### Level 1 ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Foundation

- [x] NestJS modular architecture
- [ ] TypeScript strict ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *missing `"strict": true`; `noImplicitAny: false` and `strictBindCallApply: false` are explicitly disabled* `[now]`
- [x] pnpm
- [x] Environment configuration ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`@nestjs/config` loads `.env.local`; every variable validated by zod in `env.validation.ts` (bad env fails boot); `.env.example` committed*
- [x] Prisma
- [x] PostgreSQL
- [x] DTO validation ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *global `ValidationPipe({ whitelist, transform })`*
- [x] Global exception handling ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`HttpExceptionFilter` only catches `HttpException`; Prisma errors (P2002/P2025) unmapped, 5xx never logged*
- [x] Swagger
- [x] ESLint
- [x] Prettier

### Level 2 ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Security

- [x] Authentication ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *JWT access + refresh rotation (DB table, revoked flag, daily cleanup cron)*
- [x] Authorization ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`GlobalAuthGuard` registered as `APP_GUARD`: deny-by-default JWT; `@Public()` opts a route out*
- [ ] RBAC ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`RolesGuard` + `@Roles()` are wired as `APP_GUARD`, but no route declares `@Roles()` yet ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â there are no admin-only endpoints to protect* `[now]`
- [x] Resource ownership ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *reviews enforced via `getOwnedReview()`, users self-only via `@CurrentUser()`, bookings ownership enforced (foreign id ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 404); tickets ownership `[blocked]`*
- [x] Password hashing ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *bcrypt, 10 rounds*
- [x] JWT security ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *secret/expiry from env, httpOnly+secure+sameSite cookie, rotation + revoke; refresh token still stored plaintext in DB*
- [x] CORS ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *allowlist from `CORS_ORIGINS` (comma-separated env), `credentials: true`*
- [x] Helmet ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *enabled in `main.ts` (CSP relaxed only so Swagger UI renders)*
- [x] Rate limiting ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *global `ThrottlerGuard` (`APP_GUARD`, 100 req/60 s/IP) plus `@Throttle` on `login`/`register`/`refresh`*
- [x] Input validation ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *global `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })` ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ unknown fields are a 400*
- [ ] Secret management ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *demo creds `admin@primseat.com`/`password123` live in DB + `prisma/sql/backup.sql`; `REFRESH_TOKEN_SECRET` is dead config* `[now]`
- [ ] Swagger env-gate ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`/docs` enabled in every environment; must be disabled or protected in production* `[now]`
- [ ] Real payment gateway ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`POST /payments/:bookingId/pay` is a 50/50 simulation; production needs VNPay/Momo redirect + callback + signature verification + an append-only payment-attempt log (the current `Payment` row is overwritten on retry)* `[blocked]`
- [ ] Auth completeness ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *no forgot-password / change-password endpoints (`PATCH /user` covers fullname/phone/dob only); a forgotten password means a permanently locked account* `[now]`
- [ ] Admin bootstrap ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *register only creates `USER` (`role` defaults to `"USER"`, no API path to `ADMIN`); seeds are removed, so a fresh prod DB has no admin and no content-management path ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â decide: admin CRUD phase or a documented SQL bootstrap* `[now]`
- [ ] Refresh-token reuse detection ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *rotation + revoked-check exist, but presenting an already-revoked token only throws instead of revoking the token family/session* `[now]`
- [x] Trust proxy ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`TRUST_PROXY=true` sets `express trust proxy`; default off*
- [ ] HTTPS required in production ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`COOKIE_SECURE` is env-driven (default `true`) so login breaks over plain HTTP: prod must terminate TLS, and `COOKIE_SECURE=false` is only for LAN/HTTP testing* `[before deploy]`

### Level 3 ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Reliability

- [x] Database transactions ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *interactive `$transaction` in booking create + seat holds; batch `$transaction([...])` in the cleanup cron (booking flow)*
- [x] Unique constraints ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *email, slug, seat, payment, review, refresh token ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â comprehensive*
- [x] Concurrency control ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`SeatReservation` with `@@unique([showtimeId, seatId])` is the live-availability arbiter; `BookingSeat` stays history with no extra unique. Race on insert ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ P2002 ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ 409 `SEAT_TAKEN` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â see `docs/booking-api-contract.md` Ãƒâ€šÃ‚Â§3/Ãƒâ€šÃ‚Â§5*
- [ ] Idempotency ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *momo/vnpay webhooks + booking creation when the client retries* `[blocked]`
- [ ] Payment webhook verification ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`src/integrations/` has only `redis/`; momo/vnpay/qr/email are still empty* `[blocked]`
- [ ] Retry strategy ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â `[blocked]`
- [x] Background jobs ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`ScheduleModule` enabled; refresh-token purge (daily 02:00) + booking sweep (every minute: stale `pending` bookings ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ `expired`, their payments ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ `failed`, seats freed). Seat holds are **not** swept ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â each is a Redis key that expires on its own after 600 s*
- [x] Graceful shutdown ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`app.enableShutdownHooks()` plus `PrismaService`/`RedisService` `onModuleDestroy`*
- [x] Health checks ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`GET /api/v1/health` (Terminus): `database` + `redis` separately, 503 on failure ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â api-contract Ãƒâ€šÃ‚Â§7*
- [ ] Hot-path indexes ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *verified: `seat_reservation` and `refresh_token` are indexed, but `showtime(movieId,date)`, `review(movieId)` and `booking(userId)` have no `@@index` ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ seq scans on the busiest reads* `[now]`
- [x] Request timeout + body limit ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`httpServer.requestTimeout = 15000`, `json({ limit: '1mb' })`, `urlencoded({ limit: '1mb' })`*
- [ ] Money-type convention ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *booking/seat/combo responses `Number()` every Prisma `Decimal` today (verified); keep the rule ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â every new money field must convert before leaving the service, otherwise JSON carries strings* `[now]`

### Level 4 ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Operations

- [ ] Structured logging ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`Logger` in 13 files: exception filters (5xx/429/Prisma), `AccessLogMiddleware` (one line per request: requestId, user id, method, URL, status, duration ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â never body/headers/cookies), payments outcome, the full auth lifecycle (register/login/logout/refresh rotation/refresh-token reuse/cron count), plus the Redis and cache paths. Levels gated by `NODE_ENV` (`production ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢ fatal/error/warn/log`, so cache `debug` stays off). Output is still console text (not JSON), and there is no metrics/tracing* `[now]`
- [x] Request ID + access log ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`RequestIdMiddleware` on every request (echoed as `X-Request-Id`); `AccessLogMiddleware` is registered **first** in `main.ts` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â before CORS/helmet ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â so unmatched routes, CORS rejections and body-parser failures are logged too. One `log` line per request with requestId, user id, method, URL, status and duration*
- [ ] Metrics `[prod only]`
- [ ] Tracing `[prod only]`
- [ ] Docker ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`docker-compose.dev.yml` runs local Postgres 18 + Redis (`pnpm infra:start/stop`); `Dockerfile` + `docker-compose.prod.yml` (api + postgres + redis + nginx, `migrate deploy` at boot, TLS via host certbot) cover VPS single-host deploy; no CI yet* `[before deploy]`
- [ ] CI/CD ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *no workflow* `[before deploy]`
- [ ] Database backup ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *include a restore drill: an untested backup is not a backup* `[before deploy]`
- [ ] Migration strategy ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *5 migrations committed; deploys must use `migrate deploy` ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â add a `db:deploy` script (`db:migrate` still runs `migrate dev`)* `[before deploy]`
- [ ] Monitoring `[prod only]`
- [ ] Alerting `[prod only]`
- [ ] Staging environment + deploy runbook ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`docs/demo-runbook.md` covers local demo only; production needs a staging env, deploy steps (`migrate deploy`, env, HTTPS) and a rollback procedure (backup restore)* `[before deploy]`
- [ ] Dependency audit in CI ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *run `pnpm audit` on every build; no bot configured* `[before deploy]`

### Tests

- [x] Unit tests ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *5 `*.spec.ts` files / 21 tests, all passing (`pnpm test`)*
- [ ] E2E tests ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â *`test/app.e2e-spec.ts` is still the Hello World template* `[before deploy]`
- [ ] Tests pass in CI `[before deploy]`
