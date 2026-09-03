# PrimeSeat - Backend

Backend API server for PrimeSeat movie ticket booking system. Built with NestJS, PostgreSQL, and Prisma ORM. Provides RESTful API endpoints for the PrimeSeat frontend application.

## Tech Stack

- **NestJS 11** (Node.js framework)
- **TypeScript**
- **PostgreSQL** (database)
- **Prisma 7** (ORM)
- **JWT** (@nestjs/jwt + passport) (authentication)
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
cp .env.example .env.local    # configure database URL + JWT secret
pnpm prisma generate           # generate Prisma Client
pnpm prisma migrate dev        # run migrations
pnpm run start:dev             # start dev server on port 8080
```

### Environment Variables (.env.local)
```bash
PORT=8080
DATABASE_URL="YOUR-DATABASE-URL"
JWT_SECRET="your-secret-key-here"
JWT_EXPIRES_IN="7d"
```

### Other Commands
```bash
pnpm build          # production build
pnpm start:dev      # development server
pnpm run start:prod # production server
pnpm lint           # ESLint
pnpm test           # Jest unit tests
pnpm test:e2e       # End-to-end tests
```

### Project Structure
```bash
src/
├── main.ts                    # Bootstrap (port 8080, global prefix /api/v1)
├── app.module.ts              # Root module
├── common/                    # Shared utilities
│   ├── decorators/            # Custom decorators (@CurrentUser, @Roles)
│   ├── filters/               # Exception filters
│   ├── guards/                # Auth guards (JwtAuthGuard, RolesGuard)
│   ├── interceptors/          # Response interceptors
│   └── utils/                 # Helper functions
├── config/                    # App configuration
├── database/
│   └── prisma/                # PrismaService + PrismaModule (global)
├── integrations/              # Third-party integrations (email, payment, QR)
└── modules/
    ├── auth/                  # Register, login, JWT, guards, roles
    ├── movies/                # Movie CRUD
    ├── bookings/              # Booking flow
    ├── tickets/               # Ticket management (list, detail, transfer, cancel)
    ├── users/                 # User profile management
    ├── notifications/         # Notifications
    ├── reviews/               # Reviews & ratings
    └── ...                    # Other modules
```

### API Endpoints
All endpoints use /api/v1/ prefix. See frontend features/*/api.ts for expected endpoints.
### Notes
- Frontend source: ../movie-ticket-booking-system-frontend/
- Frontend expects API at http://localhost:8080
- All API responses should match frontend TypeScript types