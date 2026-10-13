import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { Response, Request } from 'express';
import { ERROR_CODES } from '../constants/error-codes';
import { RequestWithId } from '../middlewares/request-id.middleware';

/**
 * Maps Prisma known request errors to the API error envelope so they never
 * escape as unhandled 500s:
 * - P2002 (unique constraint) → 409, code EMAIL_EXISTS when the target is the
 *   user email, generic CONFLICT otherwise. Booking seat conflicts are caught
 *   in the service layer first and rethrown as SEAT_TAKEN.
 * - P2025 (record not found) → 404 NOT_FOUND.
 * Unknown codes (P1xxx connection errors, P2xxx variant codes) are logged and
 * answered with a generic 500 envelope (no internals leaked to clients).
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<RequestWithId>();

    switch (exception.code) {
      case 'P2002': {
        const target = this.extractConstraintTarget(exception);
        const isEmail = target.includes('email');
        response.status(HttpStatus.CONFLICT).json({
          error: {
            code: isEmail ? ERROR_CODES.EMAIL_EXISTS : ERROR_CODES.CONFLICT,
            message: isEmail
              ? 'Email already exists'
              : 'Resource already exists',
          },
        });
        return;
      }
      case 'P2025':
        response.status(HttpStatus.NOT_FOUND).json({
          error: {
            code: ERROR_CODES.NOT_FOUND,
            message: 'Resource not found',
          },
        });
        return;
      default: {
        // Unmapped Prisma code (e.g. P1xxx connectivity): log internals,
        // answer with the generic envelope — never a raw stack trace.
        this.logger.error(
          `Unhandled Prisma ${exception.code} [${request.requestId ?? 'no-id'}] ${request.method} ${request.url}: ${exception.message}`,
        );
        response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
          error: {
            code: ERROR_CODES.INTERNAL_SERVER_ERROR,
            message: 'Internal server error',
          },
        });
        return;
      }
    }
  }

  private extractConstraintTarget(
    exception: Prisma.PrismaClientKnownRequestError,
  ): string {
    const target = exception.meta?.target;
    if (Array.isArray(target)) return target.join(',').toLowerCase();
    if (typeof target === 'string') return target.toLowerCase();
    return '';
  }
}
