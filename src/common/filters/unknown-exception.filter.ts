import { Catch, ExceptionFilter, ArgumentsHost, Logger } from '@nestjs/common';
import { Response, Request } from 'express';
import { ERROR_CODES } from '../constants/error-codes';
import { RequestWithId } from '../middlewares/request-id.middleware';

/**
 * Last-resort filter for exceptions that match no other filter (raw errors
 * such as TypeError). Logs the full stack with the request correlation id and
 * returns the standard error envelope without leaking internals to clients.
 * Registered FIRST so it is evaluated LAST (Nest reverses the filter list).
 */
@Catch()
export class UnknownExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(UnknownExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();

    const message =
      exception instanceof Error ? exception.message : String(exception);
    const stack = exception instanceof Error ? exception.stack : undefined;

    this.logger.error(
      `Unhandled exception [${request.requestId ?? 'no-id'}] ${request.method} ${request.url}: ${message}`,
      stack,
    );

    response.status(500).json({
      error: {
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
      },
    });
  }
}
