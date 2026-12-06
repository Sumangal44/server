import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { db, toPublicUser } from '../lib/db';
import { failure, success } from '../lib/response';
import { authMiddleware } from '../middleware/auth';
import { updateUserSchema } from '../schema/user';
import type { AppEnv } from '../types';

export const userRoutes = new Hono<AppEnv>();

userRoutes.get('/me', authMiddleware, async (c) => {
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

userRoutes.get('/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const user = await db.getUserById(id);
  if (!user) {
    return failure(c, 404, 'USER_NOT_FOUND', 'User not found');
  }
  return success(c, toPublicUser(user));
});

userRoutes.patch(
  '/me',
  authMiddleware,
  zValidator('json', updateUserSchema, (result, c) => {
    if (result.success) {
      return;
    }
    return failure(c, 400, 'VALIDATION_ERROR', 'Validation failed', result.error.issues);
  }),
  async (c) => {
    const user = c.get('user');
    if (!user) {
      return failure(c, 401, 'UNAUTHORIZED', 'Missing bearer token');
    }
    const body = c.req.valid('json');
    const name = body.name ?? user.name;
    const email = body.email ?? user.email;
    const updated = await db.updateUser(user.id, name, email);
    if (!updated) {
      return failure(c, 404, 'USER_NOT_FOUND', 'User not found');
    }
    return success(c, toPublicUser(updated));
  },
);

userRoutes.delete('/me', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!user) {
    return failure(c, 401, 'UNAUTHORIZED', 'Missing bearer token');
  }
  await db.deleteTodosByUser(user.id);
  await db.deleteUser(user.id);
  return success(c, { message: 'Account deleted successfully' });
});
