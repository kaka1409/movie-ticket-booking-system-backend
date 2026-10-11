import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * The two fields of the request this middleware reads. `requestId` is stamped
 * by `RequestIdMiddleware` (registered right after this one) and `user` by the
 * global JWT guard. Declared locally so `RequestWithId` stays the id
 * middleware's own contract and the filters' shared type.
 */
type AccessLogRequest = Request & {
  requestId?: string;
  user?: { id: string };
};

/**
 * One line per HTTP request — method, URL, status, duration, correlation id
 * and (on authenticated routes) the caller's user id.
 *
 * **Never log the body, the `Authorization` header, or cookies.** `POST
 * /auth/login` sends the password in the body and the refresh token travels in
 * an HttpOnly cookie, so any of those would leak a credential straight into
 * the logs. The URL is safe — no endpoint carries a secret on its query string
 * — but the body never is.
 *
 * Logged at `log`, so it survives the production level set in `main.ts` while
 * the per-request cache noise (`CacheInterceptor`, at `debug`) stays off.
 * Registered as the **first** middleware there, before CORS and helmet, so
 * unmatched routes, CORS rejections and body-parser failures are logged too;
 * an interceptor would only ever see routed handlers.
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
