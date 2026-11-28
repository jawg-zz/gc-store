// Production entrypoint: serve the Hono app over Node HTTP.
import { serve } from '@hono/node-server';
import app from './app.js';
import { configured } from './gateway.js';

const port = Number(process.env.PORT) || 3000;

const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(
    `Georgina Collections store listening on :${info.port} (gateway: ${configured() ? 'configured' : 'not configured'})`,
  );
});

server.on('error', (err) => {
  console.error('server error:', err);
  process.exit(1);
});
