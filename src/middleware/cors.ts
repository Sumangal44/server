import { cors } from 'hono/cors';
import { config } from '../config';

export const corsMiddleware = cors({
  origin: config.corsOrigin,
  allowHeaders: ['Content-Type', 'Authorization'],
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
});
