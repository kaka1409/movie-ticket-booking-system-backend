import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

const REQUEST_ID_HEADER = 'X-Request-Id';
/** Accept a client-supplied id only if it looks safe to echo back. */
const SAFE_ID_REGEX = /^[A-Za-z0-9._-]{8,64}$/;

export type RequestWithId = Request & { requestId?: string };

/**
 * Assigns every request a correlation id (reusing a valid client
 * `X-Request-Id` when present), echoes it on the response, and exposes it on
 * `req.requestId` for the exception filters to log.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.header(REQUEST_ID_HEADER);
    const requestId =
      incoming && SAFE_ID_REGEX.test(incoming) ? incoming : randomUUID();

    (req as RequestWithId).requestId = requestId;
    res.setHeader(REQUEST_ID_HEADER, requestId);
    next();
  }
}
