import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { SuccessResponse } from '../response/success.response';

export interface WrappedResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<
  T,
  WrappedResponse<T>
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<WrappedResponse<T>> {
    return next.handle().pipe(
      map((data: unknown): WrappedResponse<T> => {
        if (data instanceof SuccessResponse) {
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
