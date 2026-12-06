import type { Context } from 'hono';
import { failure } from '../lib/response';

export const notFoundHandler = (c: Context) => {
  return failure(c, 404, 'NOT_FOUND', 'Route not found');
};
