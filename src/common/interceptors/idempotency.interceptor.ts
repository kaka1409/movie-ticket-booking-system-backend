import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { Observable, firstValueFrom, of } from 'rxjs';
import { IDEMPOTENT_ROUTE_KEY } from '../decorators/idempotent.decorator';
import { IDEMPOTENCY_HEADER } from '../idempotency/constants';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { hashRequest } from '../idempotency/utils/request-hash.util';

/** Signed-in request as it looks once the guards have run. */
interface IdempotentRequest {
  headers: Record<string, string | string[] | undefined>;
  params: Record<string, string>;
  query: Record<string, unknown>;
  body: unknown;
  user?: { id?: string };
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly idempotency: IdempotencyService,
    private readonly reflector: Reflector,
  ) {}

  /**
   * Must sit **outside** `TransformInterceptor`: it stores and replays the
   * finished `{ data }` envelope, so a retried create returns the exact body
   * (and, through the route metadata, the same status) the client first got.
   */
  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const route = this.reflector.getAllAndOverride<string | undefined>(
      IDEMPOTENT_ROUTE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!route) return next.handle();

    const request = context.switchToHttp().getRequest<IdempotentRequest>();
    const header = request.headers[IDEMPOTENCY_HEADER];
    const key = Array.isArray(header) ? header[0] : header;
    // The header is optional: without it the route keeps its plain semantics.
    if (key === undefined) return next.handle();
    // Guards run before interceptors, so this only skips unauthenticated calls.
    const userId = request.user?.id;
    if (!userId) return next.handle();

    const claim = await this.idempotency.begin({
      userId,
      route,
      key,
      requestHash: hashRequest({
        params: request.params,
        query: request.query,
        body: request.body,
      }),
    });
    if (claim.kind === 'replay') {
      context
        .switchToHttp()
        .getResponse<Response>()
        .setHeader('Idempotency-Replayed', 'true');
      return of(claim.response);
    }

    try {
      const response = await firstValueFrom<unknown>(
        next.handle() as Observable<unknown>,
      );
      await this.idempotency.complete(claim.id, response);
      return of(response);
    } catch (error) {
      await this.idempotency.release(claim.id);
      throw error;
    }
  }
}
