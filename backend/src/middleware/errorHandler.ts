import { ErrorRequestHandler } from 'express';
import { AppError } from '../shared/errors/AppError';
import { logger } from '../shared/logger/logger';

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof AppError) {
    // Log known application errors at warn level
    logger.warn('Application error', {
      requestId: req.requestId,
      code: err.code,
      message: err.message,
      statusCode: err.statusCode,
      path: req.path,
      method: req.method,
    });
    res.status(err.statusCode).json({
      status: 'error',
      message: err.message,
      code: err.code,
    });
    return;
  }
  // body-parser / express.json() sends a SyntaxError with statusCode 400 for malformed JSON
  const httpStatus = (err as { status?: number; statusCode?: number }).status
    ?? (err as { status?: number; statusCode?: number }).statusCode;
  if (httpStatus && httpStatus >= 400 && httpStatus < 500) {
    logger.warn('Client error', {
      requestId: req.requestId,
      statusCode: httpStatus,
      message: (err as Error).message || 'Bad request',
      path: req.path,
      method: req.method,
    });
    res.status(httpStatus).json({
      status: 'error',
      message: (err as Error).message || 'Bad request',
      code: 'BAD_REQUEST',
    });
    return;
  }
  // Unexpected server error - log with full stack trace
  logger.error('Unexpected server error', {
    requestId: req.requestId,
    error: err instanceof Error ? err.message : String(err),
    stack: err instanceof Error ? err.stack : undefined,
    path: req.path,
    method: req.method,
  });
  const msg = (err as Error)?.message || 'Internal server error';
  res.status(500).json({ status: 'error', message: msg, code: 'INTERNAL_ERROR' });
};
