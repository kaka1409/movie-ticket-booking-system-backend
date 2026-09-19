import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Response } from 'express';
import { Observable, map } from 'rxjs';
import { SuccessResponse } from '../response/success.response';

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      map((data) => {
        if (data instanceof SuccessResponse) {
          const response: any = {
            data: data.data
          };
          
          if (data.meta) response.meta = data.meta;
          return response;
        }
        return { data };
      }),
    );
  }
}
