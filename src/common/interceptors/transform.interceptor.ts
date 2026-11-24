import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { SuccessResponse } from '../response/success.response';
import { RAW_RESPONSE_KEY } from '../decorators/raw-response';

export interface WrappedResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

/**
 * The envelope's `M` is constrained to an object, so every instance satisfies
 * this guard. `instanceof` alone would type its parameters as `any` and trip
 * `no-unsafe-assignment` on the assignment below.
 */
function isSuccessEnvelope(
  value: unknown,
): value is SuccessResponse<unknown, Record<string, unknown>> {
  return value instanceof SuccessResponse;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<
  T,
  WrappedResponse<T>
> {
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<WrappedResponse<T>> {
    const isRaw = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isRaw)
      return next.handle() as unknown as Observable<WrappedResponse<T>>;

    return next.handle().pipe(
      map((data: unknown): WrappedResponse<T> => {
        if (isSuccessEnvelope(data)) {
          const response: WrappedResponse<T> = { data: data.data as T };
          if (data.meta) {
            response.meta = data.meta;
          }
          return response;
        }
        return { data: data as T };
      }),
    );
  }
}
