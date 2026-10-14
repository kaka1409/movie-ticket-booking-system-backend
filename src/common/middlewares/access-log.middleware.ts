import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Extra fields read here: `requestId` (`RequestIdMiddleware`) + `user`
 * (JWT guard); declared locally to avoid cross-imports.
 */
type AccessLogRequest = Request & {
  requestId?: string;
  user?: { id: string };
};

/**
 * One log line per request (method/URL/status/duration/id/user). Never
 * body/`Authorization`/cookies (login password, refresh cookie). Logged at
 * `log` (survives prod level; cache `debug` stays off). First middleware so
 * unmatched/CORS/body-parser failures log too — interceptors only see
 * routed handlers.
 */
@Injectable()
export class AccessLogMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: AccessLogRequest, res: Response, next: NextFunction): void {
    const startedAt = process.hrtime.bigint();

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const userId = req.user?.id ?? '-';

      this.logger.log(
        `[${req.requestId ?? 'no-id'}] user=${userId} ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)}ms`,
      );
    });

    next();
  }
}
