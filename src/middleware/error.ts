import type { Context } from 'hono';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors';
import { failure } from '../lib/response';

export const errorHandler = async (err: Error, c: Context) => {
  if (err instanceof ZodError) {
    return failure(c, 400, 'VALIDATION_ERROR', 'Validation failed', err.issues);
  }
  if (err instanceof AppError) {
    return failure(c, err.statusCode, err.code, err.message, err.details);
  }
  console.error('[unhandled_error]', err);
  return failure(c, 500, 'INTERNAL_ERROR', 'Internal server error');
};
