import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
} from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { Response } from 'express';
import { ERROR_CODES } from '../constants/error-codes';

/**
 * Maps Prisma known request errors to the API error envelope so they never
 * escape as unhandled 500s:
 * - P2002 (unique constraint) → 409, code EMAIL_EXISTS when the target is the
 *   user email, generic CONFLICT otherwise. Booking seat conflicts are caught
 *   in the service layer first and rethrown as SEAT_TAKEN.
 * - P2025 (record not found) → 404 NOT_FOUND.
 * Unknown Prisma error codes are rethrown untouched.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();

    switch (exception.code) {
      case 'P2002': {
        const target = this.extractTarget(exception);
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
      default:
        throw exception;
    }
  }

  private extractTarget(
    exception: Prisma.PrismaClientKnownRequestError,
  ): string {
    const target = exception.meta?.target;
    if (Array.isArray(target)) return target.join(',').toLowerCase();
    if (typeof target === 'string') return target.toLowerCase();
    return '';
  }
}
