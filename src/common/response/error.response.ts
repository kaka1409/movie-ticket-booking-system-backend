import { HttpException, HttpStatus } from '@nestjs/common';

export interface ErrorDetail {
  code: string;
  message: string;
  field?: string;
  detail?: string;
}

export interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  };
}

/**
 * Constructor shape of {@link AppException}. Exported so specs can type a
 * caught value (`Partial<AppExceptionInit>`) instead of reaching for `any`.
 */
export interface AppExceptionInit {
  code: string;
  message: string;
  status: number;
  details?: ErrorDetail[];
}

export class AppException extends HttpException {
  readonly code: string;
  readonly details?: ErrorDetail[];

  constructor(params: AppExceptionInit) {
    const body: ErrorResponseBody = {
      error: {
        code: params.code,
        message: params.message,
        ...(params.details && { details: params.details }),
      },
    };

    super(body, params.status || HttpStatus.INTERNAL_SERVER_ERROR);
    this.code = params.code;
    this.details = params.details;
  }
}
