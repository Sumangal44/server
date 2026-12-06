import { Hono } from 'hono';
import { db } from '../lib/db';

export const healthRoutes = new Hono();

healthRoutes.get('/', (c) => {
  return c.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

healthRoutes.get('/ready', (c) => {
  const healthy = db.ping();
  if (!healthy) {
    return c.json({ status: 'error', checks: { database: 'down' } }, 503);
  }
  return c.json({
    status: 'ok',
    checks: { database: 'up' },
    timestamp: new Date().toISOString(),
  });
});
