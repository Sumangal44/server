import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { db } from '../lib/db';
import { failure, success } from '../lib/response';
import { authMiddleware } from '../middleware/auth';
import { createTodoSchema, updateTodoSchema } from '../schema/todo';
import type { AppEnv } from '../types';

export const todoRoutes = new Hono<AppEnv>();

todoRoutes.get('/', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!user) {
    return failure(c, 401, 'UNAUTHORIZED', 'Missing bearer token');
  }
  const todos = await db.getTodosByUser(user.id);
  return success(c, todos);
});

todoRoutes.post(
  '/',
  authMiddleware,
  zValidator('json', createTodoSchema, (result, c) => {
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
    const todo = await db.createTodo(user.id, body.title);
    return success(c, todo, 201);
  },
);

todoRoutes.patch(
  '/:id',
  authMiddleware,
  zValidator('json', updateTodoSchema, (result, c) => {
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
    const todoId = Number(c.req.param('id'));
    const body = c.req.valid('json');
    const existing = await db.getTodoById(todoId, user.id);
    if (!existing) {
      return failure(c, 404, 'TODO_NOT_FOUND', 'Todo not found');
    }
    const updated = await db.updateTodo(
      todoId,
      user.id,
      body.title ?? existing.title,
      body.isDone ?? existing.isDone,
    );
    if (!updated) {
      return failure(c, 404, 'TODO_NOT_FOUND', 'Todo not found');
    }
    return success(c, updated);
  },
);

todoRoutes.delete('/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!user) {
    return failure(c, 401, 'UNAUTHORIZED', 'Missing bearer token');
  }
  const todoId = Number(c.req.param('id'));
  const existing = await db.getTodoById(todoId, user.id);
  if (!existing) {
    return failure(c, 404, 'TODO_NOT_FOUND', 'Todo not found');
  }
  const deleted = await db.deleteTodo(todoId, user.id);
  if (!deleted) {
    return failure(c, 404, 'TODO_NOT_FOUND', 'Todo not found');
  }
  return success(c, { message: 'Todo deleted successfully' });
});
