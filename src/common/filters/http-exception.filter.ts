import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  Logger,
} from '@nestjs/common';
import { AppException } from '../response/error.response';
import { ERROR_CODES } from '../constants/error-codes';
import { Response, Request } from 'express';
import { RequestWithId } from '../middlewares/request-id.middleware';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<RequestWithId>();
    const status = exception.getStatus();

    if (exception instanceof AppException) {
      if (status >= 500) {
        this.logger.error(
          `5xx [${request.requestId ?? 'no-id'}] ${request.method} ${request.url} ${exception.code}: ${exception.message}`,
        );
      }
      response.status(status).json(exception.getResponse());
      return;
    }

    const exceptionResponse = exception.getResponse();
    // ValidationPipe failures carry the detail in the response object
    // ({ message: [...] }), while exception.message stays the generic class
    // default ("Bad Request Exception") — prefer the object message.
    const responseMessage =
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      'message' in exceptionResponse
        ? (exceptionResponse as { message?: unknown }).message
        : undefined;
    const message =
      typeof exceptionResponse === 'string'
        ? exceptionResponse
        : Array.isArray(responseMessage)
          ? responseMessage.join(', ')
          : typeof responseMessage === 'string'
            ? responseMessage
            : exception.message;

    if (status >= 500) {
      this.logger.error(
        `5xx [${request.requestId ?? 'no-id'}] ${request.method} ${request.url} ${status}: ${message}`,
      );
    } else if (status === 429) {
      this.logger.warn(
        `429 [${request.requestId ?? 'no-id'}] ${request.method} ${request.url} (rate limited)`,
      );
    }

    response.status(status).json({
      error: {
        code: this.mapHttpStatusToErrorCode(status),
        message:
          status === 429
            ? 'Too many requests — please slow down and retry later'
            : Array.isArray(message)
              ? message.join(', ')
              : message,
      },
    });
  }

  private mapHttpStatusToErrorCode(status: number): string {
    const map: Record<number, string> = {
      400: ERROR_CODES.VALIDATION_ERROR,
      401: ERROR_CODES.UNAUTHORIZED,
      403: ERROR_CODES.FORBIDDEN,
      404: ERROR_CODES.NOT_FOUND,
      409: ERROR_CODES.CONFLICT,
      422: ERROR_CODES.VALIDATION_ERROR,
      429: ERROR_CODES.RATE_LIMITED,
      500: ERROR_CODES.INTERNAL_SERVER_ERROR,
      502: ERROR_CODES.SERVICE_UNAVAILABLE,
      503: ERROR_CODES.SERVICE_UNAVAILABLE,
    };
    return map[status] || 'UNKNOWN_ERROR';
  }
}
