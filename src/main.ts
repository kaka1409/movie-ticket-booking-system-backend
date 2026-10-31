import { NestFactory, Reflector } from '@nestjs/core';
import { ValidationPipe, Logger, type LogLevel } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import { ConfigService } from '@nestjs/config';
import {
  json,
  urlencoded,
  type Application as ExpressApplication,
} from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { IdempotencyInterceptor } from './common/interceptors/idempotency.interceptor';
import { IdempotencyService } from './common/idempotency/idempotency.service';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { UnknownExceptionFilter } from './common/filters/unknown-exception.filter';
import { AppException } from './common/response/error.response';
import { ERROR_CODES } from './common/constants/error-codes';
import { RequestIdMiddleware } from './common/middlewares/request-id.middleware';
import { AccessLogMiddleware } from './common/middlewares/access-log.middleware';
import { RedisIoAdapter } from './integrations/redis/redis-io.adapter';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Everything below `log` is per-request chatter — never wanted in production. */
const PRODUCTION_LOG_LEVELS: LogLevel[] = ['fatal', 'error', 'warn', 'log'];
const DEVELOPMENT_LOG_LEVELS: LogLevel[] = [
  'fatal',
  'log',
  'error',
  'warn',
  'debug',
  'verbose',
];

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');
  const nodeEnv = config.get<string>('NODE_ENV') ?? 'development';

  app.enableShutdownHooks();

  // Log levels first: CacheInterceptor debug would emit one line/request;
  // only bootstrap/Redis/cron/access-log use 'log'.
  app.useLogger(
    nodeEnv === 'production' ? PRODUCTION_LOG_LEVELS : DEVELOPMENT_LOG_LEVELS,
  );

  app.setGlobalPrefix('api/v1');

  // First on purpose (pre-CORS/helmet) so unmatched/CORS/body failures
  // log; see AccessLogMiddleware.
  const accessLogMiddleware = new AccessLogMiddleware();
  app.use(accessLogMiddleware.use.bind(accessLogMiddleware));

  // Behind Nginx/Docker the real client IP lives in X-Forwarded-For
  if (config.get<string>('TRUST_PROXY') === 'true') {
    const expressApp = app.getHttpAdapter().getInstance() as ExpressApplication;
    expressApp.set('trust proxy', 1);
  }

  const corsOrigins = (config.get<string>('CORS_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    exposedHeaders: ['X-Request-Id', 'Idempotency-Replayed'],
  });

  // Socket.IO over the same HTTP server + Redis pub/sub so notification pushes
  // fan out across instances. CORS must be set here (the gateway decorator is
  // evaluated before env is loaded). connectToRedis is best-effort: boot never
  // hangs when Redis is down.
  const redisIoAdapter = new RedisIoAdapter(
    app,
    {
      host: config.get<string>('REDIS_HOST') ?? 'localhost',
      port: config.get<number>('REDIS_PORT') ?? 6379,
      password: config.get<string>('REDIS_PASSWORD') || undefined,
      db: config.get<number>('REDIS_DB') ?? 0,
    },
    { origin: corsOrigins, credentials: true },
  );
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Explicit body limit (default 100kb is silent otherwise) + request timeout
  app.use(json({ limit: '1mb' }));
  app.use(urlencoded({ extended: true, limit: '1mb' }));
  const httpServer = app.getHttpServer() as import('http').Server & {
    requestTimeout?: number;
  };
  httpServer.requestTimeout = 15000;

  app.use(cookieParser());

  const requestIdMiddleware = new RequestIdMiddleware();
  app.use(requestIdMiddleware.use.bind(requestIdMiddleware));

  // Idempotency is the outer interceptor: it must capture (and replay) the
  // envelope TransformInterceptor produces, not the raw handler value.
  app.useGlobalInterceptors(
    new IdempotencyInterceptor(app.get(IdempotencyService), app.get(Reflector)),
    new TransformInterceptor(app.get(Reflector)),
  );
  // Order matters: Nest reverses the list, so catch-all runs last
  app.useGlobalFilters(
    new UnknownExceptionFilter(),
    new PrismaExceptionFilter(),
    new HttpExceptionFilter(),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors: ValidationError[]) => {
        const details: { code: string; message: string; field: string }[] = [];
        const collect = (items: ValidationError[], parent = '') => {
          for (const item of items) {
            const field = parent ? `${parent}.${item.property}` : item.property;
            for (const message of Object.values(item.constraints ?? {})) {
              details.push({
                code: ERROR_CODES.VALIDATION_ERROR,
                message,
                field,
              });
            }
            collect(item.children ?? [], field);
          }
        };
        collect(errors);
        return new AppException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Validation failed',
          status: 400,
          details,
        });
      },
    }),
  );

  // Swagger — disabled by default in production (ENABLE_SWAGGER=true to force)
  const swaggerFlag = config.get<string | undefined>('ENABLE_SWAGGER');
  const enableSwagger =
    swaggerFlag === 'true' ||
    (swaggerFlag !== 'false' && nodeEnv !== 'production');

  if (enableSwagger) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('PRIMESEAT - Movie Ticket Booking API')
      .setDescription(
        'RESTful API documentation for Movie Ticket Booking System',
      )
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          in: 'header',
          name: 'Authorization',
          description: 'Enter access token in format: Bearer <JWT>',
        },
        'JWT-auth',
      )
      .addTag('Auth', 'Authentication, login, register, refresh token, logout')
      .addTag('Users', 'User profile management')
      .addTag('Movies', 'Browse movies, movie details')
      .addTag('Showtimes', 'Movie showtimes and cinema schedules')
      .addTag('Reviews', 'Movie reviews, ratings, and comments')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  const port = config.get<number>('PORT') ?? 8080;
  await app.listen(port);
  logger.log(
    `Listening on :${port} | Swagger ${enableSwagger ? 'ON (/docs)' : 'OFF'} | CORS: ${corsOrigins.join(', ') || '(none)'}`,
  );
}
void bootstrap();
