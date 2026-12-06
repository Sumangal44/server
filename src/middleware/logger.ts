import type { Context, Next } from 'hono';
import { logger } from '../lib/logger';

export const loggerMiddleware = async (c: Context, next: Next) => {
  const start = Date.now();
  const requestId = crypto.randomUUID();
  await next();
  const latencyMs = Date.now() - start;
  logger.info('request.completed', {
    requestId,
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    latencyMs,
  });
};
