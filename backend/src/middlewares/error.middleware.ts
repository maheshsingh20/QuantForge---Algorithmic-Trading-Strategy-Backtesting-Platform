import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import logger from '../utils/logger';
interface AppError extends Error {
  statusCode?: number;
}
export function errorMiddleware(
  err: AppError,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void {
  const statusCode = err.statusCode ?? 500;
  const isProduction = process.env.NODE_ENV === 'production';

  if (err instanceof ZodError) {
    res.status(400).json({
      message: 'Validation error',
      errors: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
    return;
  }

  if (statusCode >= 500) {
    logger.error('Unhandled error', { error: err.message, stack: err.stack, path: req.path });
  }
  res.status(statusCode).json({
    message: err.message || 'Internal server error',
    ...(isProduction ? {} : { stack: err.stack }),
  });
}