import { Hono } from 'hono';
import { corsMiddleware } from './middleware/cors';
import { errorHandler } from './middleware/error';
import { loggerMiddleware } from './middleware/logger';
import { notFoundHandler } from './middleware/notFound';
import { authRoutes } from './routes/auth';
import { healthRoutes } from './routes/health';
import { todoRoutes } from './routes/todos';
import { userRoutes } from './routes/users';
import type { AppEnv } from './types';

export const createApp = (): Hono<AppEnv> => {
  const app = new Hono<AppEnv>();

  app.use('*', corsMiddleware);
  app.use('*', loggerMiddleware);
  app.notFound(notFoundHandler);
  app.onError(errorHandler);

  app.route('/health', healthRoutes);
  app.route('/auth', authRoutes);
  app.route('/users', userRoutes);
  app.route('/todos', todoRoutes);

  return app;
};
