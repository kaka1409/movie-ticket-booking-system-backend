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
 * P2002→409 (EMAIL_EXISTS on user email, else CONFLICT; seat races
 * pre-mapped to SEAT_TAKEN in services). P2025→404. Unknown codes: log +
 * generic 500, no leak.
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
