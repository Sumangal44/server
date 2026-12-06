import { createApp } from './app';
import { config } from './config';

const app = createApp();

Bun.serve({
  port: config.port,
  fetch: app.fetch,
});

console.log(`Server is running on http://localhost:${config.port}`);
export default app;
