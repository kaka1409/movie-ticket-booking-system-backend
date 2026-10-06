import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
} from '@nestjs/common';
import { AppException } from '../response/error.response';
import { ERROR_CODES } from '../constants/error-codes';
import { Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const status = exception.getStatus();

    if (exception instanceof AppException) {
      response.status(status).json(exception.getResponse());
      return;
    }

    const exceptionResponse = exception.getResponse();
    const message =
      typeof exceptionResponse === 'string'
        ? exceptionResponse
        : exception.message;

    response.status(status).json({
      error: {
        code: this.mapStatusToCode(status),
        message: Array.isArray(message) ? message.join(', ') : message,
      },
    });
  }

  private mapStatusToCode(status: number): string {
    const map: Record<number, string> = {
      400: ERROR_CODES.VALIDATION_ERROR,
      401: ERROR_CODES.UNAUTHORIZED,
      403: ERROR_CODES.FORBIDDEN,
      404: ERROR_CODES.NOT_FOUND,
      409: ERROR_CODES.CONFLICT,
      500: ERROR_CODES.INTERNAL_SERVER_ERROR,
    };
    return map[status] || 'UNKNOWN_ERROR';
  }
}
