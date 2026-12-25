import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: Record<string, unknown> = { message: 'Internal server error' };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const response = exception.getResponse();
      body = typeof response === 'string' ? { message: response } : (response as Record<string, unknown>);
    } else {
      const err = exception as Error & { code?: string };
      if (err?.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        body = { message: 'A record with that unique value already exists' };
      } else if (err?.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        body = { message: 'Record not found' };
      } else {
        this.logger.error(`${req.method} ${req.url} -> ${err?.message}`, err?.stack);
      }
    }

    res.status(status).json({
      statusCode: status,
      path: req.url,
      timestamp: new Date().toISOString(),
      ...body,
    });
  }
}
