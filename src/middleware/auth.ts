import type { Context, Next } from 'hono';
import { verifyAccessToken } from '../lib/auth';
import type { User } from '../lib/db';
import { db } from '../lib/db';
import { failure } from '../lib/response';

export const authMiddleware = async (
  c: Context<{ Variables: { user?: User } }>,
  next: Next,
): Promise<Response | undefined> => {
  const header = c.req.header('Authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) {
    return failure(c, 401, 'UNAUTHORIZED', 'Missing bearer token');
  }
  const payload = await verifyAccessToken(token);
  if (!payload) {
    return failure(c, 401, 'TOKEN_INVALID', 'Invalid or expired token');
  }
  const user = await db.getUserById(payload.sub);
  if (!user) {
    return failure(c, 401, 'TOKEN_INVALID', 'Token owner no longer exists');
  }
  if (user.tokenVersion !== payload.tv) {
    return failure(c, 401, 'TOKEN_REVOKED', 'Token has been revoked');
  }
  c.set('user', user);
  await next();
};
