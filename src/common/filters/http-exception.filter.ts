import {
  ExceptionFilter, Catch, ArgumentsHost, HttpException
} from '@nestjs/common'

import { Response } from 'express';

export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: any, host: ArgumentsHost) {
    const context = host.switchToHttp()
    const response = context.getResponse<Response>()
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse()

    response.status(status).json({
      statusCode: status,
      message: typeof exceptionResponse === 'string' 
        ? exceptionResponse
        : (exception as any).message,
      error: typeof exceptionResponse === 'string'
        ? exception
        : (exceptionResponse as any).error
    })
  }
}