```markdown
# AGENTS.md

## Commands

```bash
pnpm dev            # start dev server (port 8080)
pnpm build          # production build
pnpm start:prod     # production server
pnpm lint           # ESLint
pnpm test           # Jest unit tests
pnpm test:e2e       # End-to-end tests
Architecture
- NestJS 11 + TypeScript — modular architecture under src/modules/
- Port: 8080 (matches frontend BACKEND_URL)
- Global prefix: /api/v1 (all routes prefixed automatically)
- Validation: class-validator + class-transformer with ValidationPipe({ whitelist: true, transform: true })
- CORS: enabled (for frontend dev server)
Project Structure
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
    ├── combo/                 # Combo items
    ├── movies/                # Movie CRUD
    ├── notifications/         # Notifications
    ├── payments/              # Payment processing
    ├── refunds/               # Refund processing
    ├── reviews/               # Reviews & ratings
    ├── seats/                 # Seat management
    ├── showtimes/             # Showtime management
    ├── tickets/               # Ticket management
    └── users/                 # User profile management
Tech Stack
- Framework: NestJS 11
- Database: PostgreSQL
- ORM: Prisma 7 (prisma-client-js provider)
- Auth: JWT (@nestjs/jwt + passport + passport-jwt)
- Password hashing: bcrypt
- Validation: class-validator + class-transformer
- Config: @nestjs/config (loads .env.local)
- API docs: @nestjs/swagger
Environment Variables (.env.local)
PORT=8080
DATABASE_URL="postgresql://postgres:password@localhost:5432/movie_booking?schema=public"
JWT_SECRET="your-secret-key"
JWT_EXPIRES_IN="7d"
Convention: .env.example (committed, template) and .env.local (gitignored, actual values).
Prisma
pnpm prisma init            # initialize Prisma
pnpm prisma generate        # generate Prisma Client
pnpm prisma migrate dev     # create migration
pnpm prisma migrate deploy  # apply migrations in production
pnpm prisma db push         # push schema without migration
pnpm prisma studio          # open Prisma Studio GUI
Schema file: prisma/schema.prisma
Generated client: node_modules/.prisma/client (default with prisma-client-js provider)
Key Conventions
- Global prefix: All API routes use /api/v1/ prefix
- DTO validation: All request bodies validated with class-validator decorators
- Auth: JWT token in Authorization: Bearer <token> header
- Roles: role enum on User model — USER or ADMIN
- Module pattern: Each feature has *.module.ts, *.controller.ts, *.service.ts, dto/
- Global PrismaModule: PrismaService available in all modules without importing
Frontend Integration
- Frontend source: ../movie-ticket-booking-system-frontend/
- Frontend libs/api.ts uses BACKEND_URL ?? "http://localhost:8080"
- Frontend has commented-out apiFetch() calls showing expected endpoints
- All API responses must match frontend TypeScript types in features/*/types.ts
API Endpoints (Planned)
Module	Endpoints
Auth	/api/v1/auth/register, /api/v1/auth/login, /api/v1/auth/profile
Movies	/api/v1/movies, /api/v1/movies/:slug
Cinemas	/api/v1/cinemas
Seats	/api/v1/seats, /api/v1/seats/prices
Food	/api/v1/combos, /api/v1/food-items, /api/v1/food-categories
Tickets	/api/v1/tickets, /api/v1/tickets/:id
Profile	/api/v1/user
Notifications	/api/v1/notifications
Reviews	/api/v1/reviews/filters
Wishlist	/api/v1/wishlist

---