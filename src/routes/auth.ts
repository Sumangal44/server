import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { createAccessToken, hashPassword, verifyPassword } from '../lib/auth';
import { db, toPublicUser } from '../lib/db';
import { failure, success } from '../lib/response';
import { authMiddleware } from '../middleware/auth';
import { loginSchema, registerSchema } from '../schema/auth';
import type { AppEnv } from '../types';

export const authRoutes = new Hono<AppEnv>();

authRoutes.post(
  '/register',
  zValidator('json', registerSchema, (result, c) => {
    if (result.success) {
      return;
    }
    return failure(c, 400, 'VALIDATION_ERROR', 'Validation failed', result.error.issues);
  }),
  async (c) => {
    const body = c.req.valid('json');
    const existing = await db.getUserByEmail(body.email);
    if (existing) {
      return failure(c, 409, 'EMAIL_ALREADY_IN_USE', 'An account with this email already exists');
    }
    const passwordHash = await hashPassword(body.password);
    const user = await db.createUser(body.name, body.email, passwordHash);
    const accessToken = await createAccessToken(user.id, user.email, user.tokenVersion);
    return success(c, { user: toPublicUser(user), token: accessToken.token }, 201);
  },
);

authRoutes.post(
  '/login',
  zValidator('json', loginSchema, (result, c) => {
    if (result.success) {
      return;
    }
    return failure(c, 400, 'VALIDATION_ERROR', 'Validation failed', result.error.issues);
  }),
  async (c) => {
    const body = c.req.valid('json');
    const user = await db.getUserByEmail(body.email);
    if (!user) {
      return failure(c, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }
    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      return failure(c, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }
    const accessToken = await createAccessToken(user.id, user.email, user.tokenVersion);
    return success(c, { user: toPublicUser(user), token: accessToken.token });
  },
);

authRoutes.post('/logout', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!user) {
    return failure(c, 401, 'UNAUTHORIZED', 'Missing bearer token');
  }
  await db.updateUserTokenVersion(user.id, user.tokenVersion + 1);
  return success(c, { message: 'Logged out successfully' });
});

authRoutes.get('/me', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!user) {
    return failure(c, 401, 'UNAUTHORIZED', 'Missing bearer token');
  }
  const full = await db.getUserById(user.id);
  if (!full) {
    return failure(c, 401, 'UNAUTHORIZED', 'User no longer exists');
  }
  return success(c, toPublicUser(full));
});
